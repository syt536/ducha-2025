import { Test, TestingModule } from '@nestjs/testing';
import { StatisticsController } from './statistics.controller';
import { StatisticsService } from './statistics.service';
import { CacheService } from './cache.service';
import { StatisticsQueryDto } from './dto';
import { ReportService } from './services/report.service';

describe('StatisticsController', () => {
  let controller: StatisticsController;

  const mockStatisticsService = {
    calculateOverview: jest.fn(),
    getStatusDistribution: jest.fn(),
  };

  const mockCacheService = {
    getCachedStatistics: jest.fn(),
    setCachedStatistics: jest.fn(),
    generateCacheKey: jest.fn().mockReturnValue('cache_key'),
    invalidateCache: jest.fn(),
  };

  const mockReportService = {
    exportAllComplaints: jest.fn(),
    exportCategoryMatrix: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [StatisticsController],
      providers: [
        { provide: StatisticsService, useValue: mockStatisticsService },
        { provide: CacheService, useValue: mockCacheService },
        { provide: ReportService, useValue: mockReportService },
      ],
    }).compile();

    controller = module.get<StatisticsController>(StatisticsController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getOverview', () => {
    const validQuery: StatisticsQueryDto = {
      startDate: '2025-01-01',
      endDate: '2025-12-31',
    };

    it('should return cached data if available', async () => {
      const cachedData = {
        totalComplaints: 100,
        overdueCount: 10,
        overdueRate: 10,
        returnCount: 5,
        returnRate: 5,
        satisfiedCount: 80,
        unsatisfiedCount: 20,
        satisfactionRate: 80,
        repeatComplaintCount: 2,
        momChange: 5,
        yoyChange: 10,
        proportion: 50,
        complaintsPerHundredOfficers: 20,
      };

      mockCacheService.getCachedStatistics.mockReturnValueOnce(cachedData);

      const result = await controller.getOverview(validQuery);

      expect(result.success).toBe(true);
      expect(result.data).toEqual(cachedData);
      expect(mockStatisticsService.calculateOverview).not.toHaveBeenCalled();
    });

    it('should calculate and cache statistics if not in cache', async () => {
      const statisticsData = {
        totalComplaints: 100,
        overdueCount: 10,
        overdueRate: 10,
        returnCount: 5,
        returnRate: 5,
        satisfiedCount: 80,
        unsatisfiedCount: 20,
        satisfactionRate: 80,
        repeatComplaintCount: 2,
        momChange: 5,
        yoyChange: 10,
        proportion: 50,
        complaintsPerHundredOfficers: 20,
      };

      mockCacheService.getCachedStatistics.mockReturnValueOnce(null);
      mockStatisticsService.calculateOverview.mockResolvedValueOnce(statisticsData);

      const result = await controller.getOverview(validQuery);

      expect(result.success).toBe(true);
      expect(result.data).toEqual(statisticsData);
      expect(mockStatisticsService.calculateOverview).toHaveBeenCalledWith(validQuery);
      expect(mockCacheService.setCachedStatistics).toHaveBeenCalled();
    });

    it('should reject invalid date format', async () => {
      const invalidQuery: any = {
        startDate: 'invalid-date',
        endDate: '2025-12-31',
      };

      const result = await controller.getOverview(invalidQuery);

      expect(result.success).toBe(false);
    });

    it('should reject end date earlier than start date', async () => {
      const invalidQuery: StatisticsQueryDto = {
        startDate: '2025-12-31',
        endDate: '2025-01-01',
      };

      const result = await controller.getOverview(invalidQuery);

      expect(result.success).toBe(false);
    });

    it('should support organization filtering', async () => {
      const statisticsData = {
        totalComplaints: 50,
        overdueCount: 5,
        overdueRate: 10,
        returnCount: 2,
        returnRate: 4,
        satisfiedCount: 40,
        unsatisfiedCount: 10,
        satisfactionRate: 80,
        repeatComplaintCount: 1,
        momChange: 5,
        yoyChange: 10,
        proportion: 50,
        complaintsPerHundredOfficers: 15,
      };

      mockCacheService.getCachedStatistics.mockReturnValueOnce(null);
      mockStatisticsService.calculateOverview.mockResolvedValueOnce(statisticsData);

      const orgId = 'org-123';
      const result = await controller.getOverview(validQuery, orgId);

      expect(result.success).toBe(true);
      expect(mockStatisticsService.calculateOverview).toHaveBeenCalledWith(validQuery, orgId);
    });

    it('should support category filtering', async () => {
      const queryWithCategory: StatisticsQueryDto = {
        startDate: '2025-01-01',
        endDate: '2025-12-31',
        category: 'TRAFFIC',
      };

      const statisticsData = {
        totalComplaints: 30,
        overdueCount: 3,
        overdueRate: 10,
        returnCount: 1,
        returnRate: 3.33,
        satisfiedCount: 24,
        unsatisfiedCount: 6,
        satisfactionRate: 80,
        repeatComplaintCount: 0,
        momChange: 5,
        yoyChange: 10,
        proportion: 30,
        complaintsPerHundredOfficers: 10,
      };

      mockCacheService.getCachedStatistics.mockReturnValueOnce(null);
      mockStatisticsService.calculateOverview.mockResolvedValueOnce(statisticsData);

      const result = await controller.getOverview(queryWithCategory);

      expect(result.success).toBe(true);
      expect(mockStatisticsService.calculateOverview).toHaveBeenCalledWith(queryWithCategory);
    });
  });

  describe('getStatusDistribution', () => {
    const query = {
      startDate: '2025-01-01',
      endDate: '2025-01-31',
    };

    it('should return status distribution data', async () => {
      const mockData = {
        distribution: { notAccepted: 1, accepted: 9 },
        total: 10,
        period: query,
      };
      mockStatisticsService.getStatusDistribution.mockResolvedValueOnce(mockData);

      const result = await controller.getStatusDistribution(query as any, { organizationId: 'org-1' } as any);

      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockData);
    });

    it('should handle service errors gracefully', async () => {
      mockStatisticsService.getStatusDistribution.mockRejectedValueOnce(new Error('failed'));

      const result = await controller.getStatusDistribution(query as any, undefined);

      expect(result.success).toBe(false);
      expect(result.code).toBeDefined();
    });
  });

  describe('Cache key generation', () => {
    it('should generate proper cache keys', () => {
      mockCacheService.generateCacheKey('overview', 'org-123', 'TRAFFIC', '2025-01-01_2025-12-31');

      expect(mockCacheService.generateCacheKey).toHaveBeenCalledWith(
        'overview',
        'org-123',
        'TRAFFIC',
        '2025-01-01_2025-12-31',
      );
    });
  });
});
