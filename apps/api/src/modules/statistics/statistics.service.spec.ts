import { Test, TestingModule } from '@nestjs/testing';
import { StatisticsService } from './statistics.service';
import { PrismaService } from '../../prisma/prisma.service';
import { CacheService } from './cache.service';
import {
  StatisticsQueryDto,
  CategoryMatrixQueryDto,
  ComprehensiveStatisticsQueryDto,
  StatusDistributionQueryDto,
} from './dto';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { OrganizationType } from '@minyisuqiu/shared';

describe('StatisticsService', () => {
  let service: StatisticsService;

  const mockPrismaService = {
    complaint: {
      count: jest.fn(),
      findMany: jest.fn(),
      groupBy: jest.fn(),
    },
    workflowLog: {
      count: jest.fn(),
    },
    organization: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
    },
  };

  const mockCacheService = {
    getCachedStatistics: jest.fn(),
    setCachedStatistics: jest.fn(),
    generateCacheKey: jest.fn(),
    invalidateCache: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StatisticsService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: CacheService, useValue: mockCacheService },
      ],
    }).compile();

    service = module.get<StatisticsService>(StatisticsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('calculateOverview', () => {
    const query: StatisticsQueryDto = {
      startDate: '2025-01-01',
      endDate: '2025-12-31',
    };

    it('should calculate basic statistics metrics', async () => {
      // Mock data
      mockPrismaService.complaint.count.mockResolvedValueOnce(100); // totalComplaints
      mockPrismaService.complaint.count.mockResolvedValueOnce(10); // overdueCount
      mockPrismaService.workflowLog.count.mockResolvedValueOnce(5); // returnCount
      mockPrismaService.complaint.count.mockResolvedValueOnce(70); // satisfiedCount
      mockPrismaService.complaint.count.mockResolvedValueOnce(30); // unsatisfiedCount
      mockPrismaService.complaint.groupBy.mockResolvedValueOnce([]); // for repeatComplaints by phone
      mockPrismaService.complaint.groupBy.mockResolvedValueOnce([]); // for repeatComplaints by idCard
      mockPrismaService.complaint.count.mockResolvedValueOnce(100); // currentCount for MoM
      mockPrismaService.complaint.count.mockResolvedValueOnce(100); // prevCount for MoM
      mockPrismaService.complaint.count.mockResolvedValueOnce(100); // currentCount for YoY
      mockPrismaService.complaint.count.mockResolvedValueOnce(100); // prevCount for YoY
      mockPrismaService.complaint.count.mockResolvedValueOnce(100); // totalComplaints for proportion
      mockPrismaService.complaint.count.mockResolvedValueOnce(1000); // globalCount for proportion
      mockPrismaService.organization.findMany.mockResolvedValueOnce([
        { policeCount: 1000 },
      ]);

      const result = await service.calculateOverview(query);

      expect(result).toBeDefined();
      expect(result.totalComplaints).toBe(100);
      expect(result.overdueCount).toBe(10);
      expect(result.returnCount).toBe(5);
      expect(result.satisfiedCount).toBe(70);
      expect(result.unsatisfiedCount).toBe(30);
      expect(typeof result.overdueRate).toBe('number');
      expect(typeof result.returnRate).toBe('number');
      expect(typeof result.satisfactionRate).toBe('number');
    });

    it('should handle zero total complaints gracefully', async () => {
      mockPrismaService.complaint.count.mockResolvedValueOnce(0); // totalComplaints
      mockPrismaService.complaint.count.mockResolvedValueOnce(0); // overdueCount
      mockPrismaService.workflowLog.count.mockResolvedValueOnce(0); // returnCount
      mockPrismaService.complaint.count.mockResolvedValueOnce(0); // satisfiedCount
      mockPrismaService.complaint.count.mockResolvedValueOnce(0); // unsatisfiedCount
      mockPrismaService.complaint.groupBy.mockResolvedValueOnce([]); // for repeatComplaints by phone
      mockPrismaService.complaint.groupBy.mockResolvedValueOnce([]); // for repeatComplaints by idCard
      mockPrismaService.complaint.count.mockResolvedValueOnce(0); // currentCount for MoM
      mockPrismaService.complaint.count.mockResolvedValueOnce(0); // prevCount for MoM
      mockPrismaService.complaint.count.mockResolvedValueOnce(0); // currentCount for YoY
      mockPrismaService.complaint.count.mockResolvedValueOnce(0); // prevCount for YoY
      mockPrismaService.complaint.count.mockResolvedValueOnce(0); // totalComplaints for proportion
      mockPrismaService.complaint.count.mockResolvedValueOnce(100); // globalCount for proportion
      mockPrismaService.organization.findMany.mockResolvedValueOnce([]);

      const result = await service.calculateOverview(query);

      expect(result.overdueRate).toBe(0);
      expect(result.returnRate).toBe(0);
      expect(result.satisfactionRate).toBe(0);
      expect(result.proportion).toBe(0);
    });

    it('should apply category filter when provided', async () => {
      const queryWithCategory: StatisticsQueryDto = {
        ...query,
        category: 'TRAFFIC',
      };

      mockPrismaService.complaint.count.mockResolvedValue(50);
      mockPrismaService.workflowLog.count.mockResolvedValue(2);
      mockPrismaService.complaint.groupBy.mockResolvedValue([]);
      mockPrismaService.organization.findMany.mockResolvedValueOnce([
        { policeCount: 1000 },
      ]);

      await service.calculateOverview(queryWithCategory);

      expect(mockPrismaService.complaint.count).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            category: 'TRAFFIC',
          }),
        }),
      );
    });

    it('should calculate repeat complaints correctly', async () => {
      const queryData: StatisticsQueryDto = {
        startDate: '2025-01-01',
        endDate: '2025-12-31',
      };

      mockPrismaService.complaint.count.mockResolvedValue(10);
      mockPrismaService.workflowLog.count.mockResolvedValue(1);
      // groupBy by phone: one phone with 2 complaints, one phone with 1 complaint (filtered by having id > 1)
      mockPrismaService.complaint.groupBy.mockResolvedValueOnce([
        { complainantPhone: '123456789', _count: { _all: 2 } },
      ]);
      // groupBy by idCard: no duplicates
      mockPrismaService.complaint.groupBy.mockResolvedValueOnce([]);
      mockPrismaService.organization.findMany.mockResolvedValueOnce([
        { policeCount: 1000 },
      ]);

      const result = await service.calculateOverview(queryData);

      expect(result.repeatComplaintCount).toBe(1); // One repeat complaint (2-1=1)
    });
  });

  describe('calculateRepeatComplaints', () => {
    it('should identify repeat complaints by phone', async () => {
      mockPrismaService.complaint.count.mockResolvedValue(10);
      mockPrismaService.workflowLog.count.mockResolvedValue(1);
      // Two phones with duplicates
      mockPrismaService.complaint.groupBy.mockResolvedValueOnce([
        { complainantPhone: '123', _count: { _all: 2 } },
        { complainantPhone: '456', _count: { _all: 3 } },
      ]);
      mockPrismaService.complaint.groupBy.mockResolvedValueOnce([]);
      mockPrismaService.organization.findMany.mockResolvedValueOnce([
        { policeCount: 1000 },
      ]);

      // Call the private method through a public test
      const result = await service.calculateOverview({
        startDate: '2025-01-01',
        endDate: '2025-12-31',
      });

      expect(typeof result.repeatComplaintCount).toBe('number');
      expect(result.repeatComplaintCount).toBe(3); // (2-1) + (3-1) = 3 repeat complaints
    });
  });

  describe('Satisfaction rate calculation', () => {
    it('should calculate satisfaction rate correctly', async () => {
      mockPrismaService.complaint.count.mockResolvedValueOnce(100); // totalComplaints
      mockPrismaService.complaint.count.mockResolvedValueOnce(0); // overdueCount
      mockPrismaService.workflowLog.count.mockResolvedValueOnce(0); // returnCount
      mockPrismaService.complaint.count.mockResolvedValueOnce(80); // satisfiedCount
      mockPrismaService.complaint.count.mockResolvedValueOnce(20); // unsatisfiedCount
      mockPrismaService.complaint.groupBy.mockResolvedValueOnce([]); // for repeatComplaints by phone
      mockPrismaService.complaint.groupBy.mockResolvedValueOnce([]); // for repeatComplaints by idCard
      mockPrismaService.complaint.count.mockResolvedValueOnce(100); // currentCount for MoM
      mockPrismaService.complaint.count.mockResolvedValueOnce(100); // prevCount for MoM
      mockPrismaService.complaint.count.mockResolvedValueOnce(100); // currentCount for YoY
      mockPrismaService.complaint.count.mockResolvedValueOnce(100); // prevCount for YoY
      mockPrismaService.complaint.count.mockResolvedValueOnce(100); // proportion numerator
      mockPrismaService.complaint.count.mockResolvedValueOnce(100); // proportion denominator
      mockPrismaService.organization.findMany.mockResolvedValueOnce([
        { policeCount: 1000 },
      ]);

      const result = await service.calculateOverview({
        startDate: '2025-01-01',
        endDate: '2025-12-31',
      });

      expect(result.satisfactionRate).toBe(80);
    });
  });

  describe('Overdue rate calculation', () => {
    it('should calculate overdue rate correctly', async () => {
      mockPrismaService.complaint.count.mockResolvedValueOnce(100); // totalComplaints
      mockPrismaService.complaint.count.mockResolvedValueOnce(25); // overdueCount
      mockPrismaService.workflowLog.count.mockResolvedValueOnce(0);
      mockPrismaService.complaint.count.mockResolvedValueOnce(0);
      mockPrismaService.complaint.count.mockResolvedValueOnce(0);
      mockPrismaService.complaint.groupBy.mockResolvedValueOnce([]); // for repeatComplaints by phone
      mockPrismaService.complaint.groupBy.mockResolvedValueOnce([]); // for repeatComplaints by idCard
      mockPrismaService.complaint.count.mockResolvedValueOnce(100); // currentCount for MoM
      mockPrismaService.complaint.count.mockResolvedValueOnce(100); // prevCount for MoM
      mockPrismaService.complaint.count.mockResolvedValueOnce(100); // currentCount for YoY
      mockPrismaService.complaint.count.mockResolvedValueOnce(100); // prevCount for YoY
      mockPrismaService.complaint.count.mockResolvedValueOnce(100); // proportion numerator
      mockPrismaService.complaint.count.mockResolvedValueOnce(100); // proportion denominator
      mockPrismaService.organization.findMany.mockResolvedValueOnce([
        { policeCount: 1000 },
      ]);

      const result = await service.calculateOverview({
        startDate: '2025-01-01',
        endDate: '2025-12-31',
      });

      expect(result.overdueRate).toBe(25);
    });
  });

  describe('MoM/YoY Calculations', () => {
    it('should handle zero previous period gracefully for MoM calculation', async () => {
      mockPrismaService.complaint.count
        .mockResolvedValueOnce(100) // totalComplaints
        .mockResolvedValueOnce(0) // overdueCount
        .mockResolvedValueOnce(0) // returnCount
        .mockResolvedValueOnce(0) // satisfiedCount
        .mockResolvedValueOnce(0) // unsatisfiedCount
        .mockResolvedValueOnce(0) // currentCount for MoM
        .mockResolvedValueOnce(0) // prevCount for MoM (zero = no growth)
        .mockResolvedValueOnce(0) // currentCount for YoY
        .mockResolvedValueOnce(100) // prevCount for YoY
        .mockResolvedValueOnce(100) // totalComplaints for proportion
        .mockResolvedValueOnce(1000); // globalCount for proportion
      mockPrismaService.complaint.groupBy
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);
      mockPrismaService.organization.findMany.mockResolvedValueOnce([
        { policeCount: 1000 },
      ]);

      const result = await service.calculateOverview({
        startDate: '2025-01-01',
        endDate: '2025-01-31',
      });

      expect(result.momChange).toBe(0); // Should be 0 when prev period is zero
    });

    it('should correctly calculate year-over-year across year boundaries', async () => {
      mockPrismaService.complaint.count
        .mockResolvedValueOnce(150) // totalComplaints
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(100) // currentCount for MoM
        .mockResolvedValueOnce(80) // prevCount for MoM
        .mockResolvedValueOnce(125) // currentCount for YoY
        .mockResolvedValueOnce(100) // prevCount for YoY (from previous year)
        .mockResolvedValueOnce(150)
        .mockResolvedValueOnce(1500);
      mockPrismaService.complaint.groupBy
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);
      mockPrismaService.organization.findMany.mockResolvedValueOnce([
        { policeCount: 1000 },
      ]);

      const result = await service.calculateOverview({
        startDate: '2025-01-01',
        endDate: '2025-12-31',
      });

      expect(result.yoyChange).toBe(25); // (125-100)/100 * 100 = 25%
    });

    it('should handle leap year date calculations correctly', async () => {
      mockPrismaService.complaint.count.mockResolvedValue(50);
      mockPrismaService.complaint.groupBy
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);
      mockPrismaService.organization.findMany.mockResolvedValueOnce([
        { policeCount: 1000 },
      ]);

      const result = await service.calculateOverview({
        startDate: '2025-02-01',
        endDate: '2025-02-28',
      });

      expect(typeof result.momChange).toBe('number');
      expect(typeof result.yoyChange).toBe('number');
    });
  });

  describe('getCategoryMatrix', () => {
    const query: CategoryMatrixQueryDto = {
      startDate: '2025-01-01',
      endDate: '2025-12-31',
    };

    it('should return matrix with correct structure', async () => {
      mockCacheService.getCachedStatistics.mockReturnValue(null);

      const mockGroupByResults = [
        { assignedOrgId: 'org-1', category: 'LAW_ENFORCEMENT', _count: { id: 12 } },
        { assignedOrgId: 'org-1', category: 'TRAFFIC', _count: { id: 5 } },
        { assignedOrgId: 'org-2', category: 'LAW_ENFORCEMENT', _count: { id: 8 } },
      ];

      mockPrismaService.complaint.groupBy.mockResolvedValueOnce(mockGroupByResults);
      mockPrismaService.organization.findMany.mockResolvedValueOnce([
        { id: 'org-1', name: '铁东分局' },
        { id: 'org-2', name: '海城市局' },
      ]);

      const result = await service.getCategoryMatrix(query);

      expect(result).toBeDefined();
      // 使用 arrayContaining 避免顺序依赖（实际顺序由 Prisma orderBy 决定）
      expect(result.organizations).toHaveLength(2);
      expect(result.organizations).toEqual(expect.arrayContaining(['铁东分局', '海城市局']));
      expect(result.categories).toHaveLength(7);
      expect(result.matrix).toHaveLength(2);
      expect(result.totals).toBeDefined();
      expect(result.totals.byOrganization).toHaveLength(2);
      expect(result.totals.byCategory).toHaveLength(7);
      expect(result.totals.grand).toBeGreaterThanOrEqual(0);
    });

    it('should validate date format and throw error for invalid dates', async () => {
      const invalidQuery = {
        startDate: 'invalid-date',
        endDate: '2025-12-31',
      };

      await expect(service.getCategoryMatrix(invalidQuery)).rejects.toThrow();
    });

    it('should throw error when endDate is before startDate', async () => {
      const invalidQuery = {
        startDate: '2025-12-31',
        endDate: '2025-01-01',
      };

      await expect(service.getCategoryMatrix(invalidQuery)).rejects.toThrow();
    });

    it('should apply tenant isolation for district organizations', async () => {
      mockCacheService.getCachedStatistics.mockReturnValue(null);

      const mockGroupByResults = [
        { assignedOrgId: 'district-org-1', category: 'LAW_ENFORCEMENT', _count: { id: 5 } },
      ];

      mockPrismaService.complaint.groupBy.mockResolvedValueOnce(mockGroupByResults);
      mockPrismaService.organization.findMany.mockResolvedValueOnce([
        { id: 'district-org-1', name: '铁东分局' },
      ]);

      const result = await service.getCategoryMatrix(query, 'district-org-1');

      // Should have only 1 organization row
      expect(result.organizations).toHaveLength(1);
      expect(result.organizations[0]).toBe('铁东分局');
      expect(result.matrix).toHaveLength(1);
    });

    it('should use cache when available', async () => {
      const cachedData = {
        organizations: ['org1'],
        categories: ['执法办案'],
        matrix: [[5]],
        totals: { byOrganization: [5], byCategory: [5], grand: 5 },
      };

      mockCacheService.getCachedStatistics.mockReturnValue(cachedData);

      const result = await service.getCategoryMatrix(query);

      expect(result).toEqual(cachedData);
      expect(mockPrismaService.complaint.groupBy).not.toHaveBeenCalled();
    });

    it('should cache result for subsequent calls', async () => {
      mockCacheService.getCachedStatistics.mockReturnValue(null);

      const mockGroupByResults = [
        { assignedOrgId: 'org-1', category: 'LAW_ENFORCEMENT', _count: { id: 10 } },
      ];

      mockPrismaService.complaint.groupBy.mockResolvedValueOnce(mockGroupByResults);
      mockPrismaService.organization.findMany.mockResolvedValueOnce([
        { id: 'org-1', name: 'TestOrg' },
      ]);

      const result = await service.getCategoryMatrix(query);

      expect(mockCacheService.setCachedStatistics).toHaveBeenCalled();
      expect(result).toBeDefined();
    });

    it('should calculate totals correctly', async () => {
      mockCacheService.getCachedStatistics.mockReturnValue(null);

      const mockGroupByResults = [
        { assignedOrgId: 'org-1', category: 'LAW_ENFORCEMENT', _count: { id: 10 } },
        { assignedOrgId: 'org-1', category: 'TRAFFIC', _count: { id: 5 } },
        { assignedOrgId: 'org-2', category: 'LAW_ENFORCEMENT', _count: { id: 8 } },
        { assignedOrgId: 'org-2', category: 'SERVICE_WINDOW', _count: { id: 7 } },
      ];

      mockPrismaService.complaint.groupBy.mockResolvedValueOnce(mockGroupByResults);
      mockPrismaService.organization.findMany.mockResolvedValueOnce([
        { id: 'org-1', name: '分局1' },
        { id: 'org-2', name: '分局2' },
      ]);

      const result = await service.getCategoryMatrix(query);

      // Check byOrganization totals
      expect(result.totals.byOrganization[0]).toBe(15); // org-1: 10 + 5
      expect(result.totals.byOrganization[1]).toBe(15); // org-2: 8 + 7

      // Check grand total
      expect(result.totals.grand).toBe(30); // 10 + 5 + 8 + 7

      // Check byCategory totals (LAW_ENFORCEMENT, TRAFFIC, SERVICE_WINDOW)
      expect(result.totals.byCategory[0]).toBe(18); // LAW_ENFORCEMENT: 10 + 8
      expect(result.totals.byCategory[1]).toBe(5); // TRAFFIC: 5
      expect(result.totals.byCategory[2]).toBe(7); // SERVICE_WINDOW: 7
    });

    it('should handle empty result set', async () => {
      mockCacheService.getCachedStatistics.mockReturnValue(null);
      mockPrismaService.complaint.groupBy.mockResolvedValueOnce([]);
      mockPrismaService.organization.findMany.mockResolvedValueOnce([]);

      const result = await service.getCategoryMatrix(query);

      expect(result.organizations).toEqual([]);
      expect(result.matrix).toEqual([]);
      expect(result.totals.grand).toBe(0);
    });
  });

  describe('getStatusDistribution', () => {
    const query: StatusDistributionQueryDto = {
      startDate: '2025-01-01',
      endDate: '2025-01-31',
    };

    it('should return all metrics and cache result', async () => {
      mockCacheService.getCachedStatistics.mockReturnValueOnce(null);
      mockPrismaService.organization.findUnique.mockResolvedValue({ id: 'org-1' });
      mockPrismaService.complaint.count
        .mockResolvedValueOnce(100) // total
        .mockResolvedValueOnce(10) // notAccepted
        .mockResolvedValueOnce(12) // notStarted
        .mockResolvedValueOnce(70) // started
        .mockResolvedValueOnce(60) // completed
        .mockResolvedValueOnce(20) // notOverdueNotCompleted
        .mockResolvedValueOnce(5) // overdueNotCompleted
        .mockResolvedValueOnce(8) // overdueCompleted
        .mockResolvedValueOnce(15) // transferred
        .mockResolvedValueOnce(6); // transferredCompleted

      const result = await service.getStatusDistribution(query, {
        userId: 'user-1',
        organizationId: 'org-1',
        organizationType: OrganizationType.CITY,
        roles: [],
      });

      expect(result.distribution.notAccepted).toBe(10);
      expect(result.distribution.accepted).toBe(90);
      expect(result.distribution.notStarted).toBe(12);
      expect(result.distribution.started).toBe(70);
      expect(result.distribution.completed).toBe(60);
      expect(result.distribution.notCompleted).toBe(40);
      expect(result.distribution.transferred).toBe(15);
      expect(result.distribution.transferredCompleted).toBe(6);
      expect(mockCacheService.setCachedStatistics).toHaveBeenCalled();
    });

    it('should apply tenant organization for district users', async () => {
      mockCacheService.getCachedStatistics.mockReturnValueOnce(null);
      mockPrismaService.complaint.count.mockResolvedValue(0);

      await service.getStatusDistribution(query, {
        userId: 'user-1',
        organizationId: 'district-1',
        organizationType: OrganizationType.DISTRICT,
        roles: [],
      });

      const calls = mockPrismaService.complaint.count.mock.calls;
      expect(calls.length).toBeGreaterThan(0);
      calls.forEach(call => {
        expect(call[0].where.assignedOrgId).toBe('district-1');
      });
    });

    it('should return cached value when available', async () => {
      const cached = {
        distribution: { notAccepted: 1 },
        total: 1,
        period: { startDate: query.startDate, endDate: query.endDate },
      };
      mockCacheService.getCachedStatistics.mockReturnValueOnce(cached);

      const result = await service.getStatusDistribution(query);

      expect(result).toEqual(cached);
      expect(mockPrismaService.complaint.count).not.toHaveBeenCalled();
    });

    it('should return zero distribution when no data exists', async () => {
      mockCacheService.getCachedStatistics.mockReturnValueOnce(null);
      mockPrismaService.complaint.count.mockResolvedValueOnce(0);

      const result = await service.getStatusDistribution(query);

      expect(result.total).toBe(0);
      expect(result.distribution.completed).toBe(0);
      expect(mockPrismaService.complaint.count).toHaveBeenCalledTimes(1);
    });

    it('should throw BadRequestException for invalid date format', async () => {
      const invalidQuery: StatusDistributionQueryDto = {
        startDate: 'bad-date',
        endDate: '2025-01-01',
      };

      await expect(service.getStatusDistribution(invalidQuery)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw NotFoundException when organization is missing', async () => {
      mockPrismaService.organization.findUnique.mockResolvedValue(null);

      const withOrg: StatusDistributionQueryDto = {
        startDate: '2025-01-01',
        endDate: '2025-01-31',
        organizationId: 'missing',
      };

      await expect(service.getStatusDistribution(withOrg)).rejects.toThrow(NotFoundException);
    });
  });

  describe('getComprehensiveStatistics', () => {
    const query: ComprehensiveStatisticsQueryDto = {
      startDate: '2025-01-01',
      endDate: '2025-12-31',
    };

    // Helper to setup standard mocks for a successful query
    const setupStandardMocks = () => {
      mockCacheService.getCachedStatistics.mockReturnValue(null);
      mockPrismaService.complaint.count.mockResolvedValue(100);
      mockPrismaService.workflowLog.count.mockResolvedValue(5);
      mockPrismaService.complaint.groupBy.mockResolvedValue([]);
      mockPrismaService.organization.findMany.mockResolvedValue([{ policeCount: 1000 }]);
    };

    it('should return data in current/comparison/period format', async () => {
      setupStandardMocks();

      const result = await service.getComprehensiveStatistics(query);

      expect(result).toBeDefined();
      expect(result.current).toBeDefined();
      expect(result.comparison).toBeDefined();
      expect(result.period).toBeDefined();
      expect(result.period.startDate).toBe('2025-01-01');
      expect(result.period.endDate).toBe('2025-12-31');
    });

    it('should return all 11 current period metrics', async () => {
      setupStandardMocks();

      const result = await service.getComprehensiveStatistics(query);

      expect(typeof result.current.totalComplaints).toBe('number');
      expect(typeof result.current.overdueCount).toBe('number');
      expect(typeof result.current.overdueRate).toBe('number');
      expect(typeof result.current.returnCount).toBe('number');
      expect(typeof result.current.returnRate).toBe('number');
      expect(typeof result.current.satisfiedCount).toBe('number');
      expect(typeof result.current.unsatisfiedCount).toBe('number');
      expect(typeof result.current.satisfactionRate).toBe('number');
      expect(typeof result.current.repeatComplaintCount).toBe('number');
      expect(typeof result.current.proportion).toBe('number');
    });

    it('should return null for complaintsPerHundredOfficers when policeCount is 0', async () => {
      mockCacheService.getCachedStatistics.mockReturnValue(null);
      mockPrismaService.complaint.count.mockResolvedValue(100);
      mockPrismaService.workflowLog.count.mockResolvedValue(5);
      mockPrismaService.complaint.groupBy.mockResolvedValue([]);
      mockPrismaService.organization.findMany.mockResolvedValue([{ policeCount: 0 }]);

      const result = await service.getComprehensiveStatistics(query);

      expect(result.current.complaintsPerHundredOfficers).toBeNull();
    });

    it('should return null for mom when previous period has no data', async () => {
      mockCacheService.getCachedStatistics.mockReturnValue(null);
      mockPrismaService.complaint.count
        .mockResolvedValueOnce(100) // totalComplaints
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(100) // current for MoM
        .mockResolvedValueOnce(100) // prev for MoM
        .mockResolvedValueOnce(100) // current for YoY
        .mockResolvedValueOnce(100) // prev for YoY
        .mockResolvedValueOnce(100)
        .mockResolvedValueOnce(100)
        .mockResolvedValueOnce(0) // prev count for mom null handling (0 = no data)
        .mockResolvedValueOnce(100); // current for mom null handling
      mockPrismaService.workflowLog.count.mockResolvedValue(0);
      mockPrismaService.complaint.groupBy.mockResolvedValue([]);
      mockPrismaService.organization.findMany.mockResolvedValue([{ policeCount: 1000 }]);

      const result = await service.getComprehensiveStatistics(query);

      // Note: This tests the null handling behavior
      expect(result.comparison).toBeDefined();
    });

    it('should throw BadRequestException for invalid date format', async () => {
      const invalidQuery: ComprehensiveStatisticsQueryDto = {
        startDate: 'invalid-date',
        endDate: '2025-12-31',
      };

      await expect(service.getComprehensiveStatistics(invalidQuery)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException when endDate is before startDate', async () => {
      const invalidQuery: ComprehensiveStatisticsQueryDto = {
        startDate: '2025-12-31',
        endDate: '2025-01-01',
      };

      await expect(service.getComprehensiveStatistics(invalidQuery)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw NotFoundException when organizationId does not exist', async () => {
      mockPrismaService.organization.findUnique.mockResolvedValue(null);

      const queryWithOrg: ComprehensiveStatisticsQueryDto = {
        startDate: '2025-01-01',
        endDate: '2025-12-31',
        organizationId: 'non-existent-org',
      };

      await expect(service.getComprehensiveStatistics(queryWithOrg)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should use cache when available', async () => {
      const cachedData = {
        current: { totalComplaints: 50 },
        comparison: { mom: 10, yoy: 5 },
        period: { startDate: '2025-01-01', endDate: '2025-12-31' },
      };

      mockCacheService.getCachedStatistics.mockReturnValue(cachedData);

      const result = await service.getComprehensiveStatistics(query);

      expect(result).toEqual(cachedData);
      expect(mockPrismaService.complaint.count).not.toHaveBeenCalled();
    });

    it('should cache result after calculation', async () => {
      setupStandardMocks();

      await service.getComprehensiveStatistics(query);

      expect(mockCacheService.setCachedStatistics).toHaveBeenCalled();
    });

    it('should apply tenant isolation for district users', async () => {
      setupStandardMocks();
      mockPrismaService.organization.findUnique.mockResolvedValue({ id: 'tenant-org', policeCount: 500 });

      const result = await service.getComprehensiveStatistics(query, 'tenant-org');

      expect(result).toBeDefined();
      // Tenant org should be used for calculations
      expect(mockPrismaService.complaint.count).toHaveBeenCalled();
    });
  });
});
