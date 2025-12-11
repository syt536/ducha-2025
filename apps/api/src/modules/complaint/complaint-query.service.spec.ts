import {
  OrganizationType,
  TenantContext,
  UserRole,
  SlaStatus,
} from '@minyisuqiu/shared';
import { ComplaintQueryService } from './complaint-query.service';

describe('ComplaintQueryService', () => {
  let service: ComplaintQueryService;
  const prismaMock = {
    complaint: {
      findMany: jest.fn(),
      count: jest.fn(),
      findFirst: jest.fn(),
    },
  };
  const dataScopeServiceMock = {
    buildWhereClause: jest.fn((_tenant, base) => base),
  };
  const slaServiceMock = {
    getSlaStatus: jest.fn(),
  };

  const cityTenant: TenantContext = {
    userId: 'city-user',
    organizationId: 'org-city',
    organizationType: OrganizationType.CITY,
    roles: [UserRole.CITY_ADMIN],
  };

  const districtTenant: TenantContext = {
    userId: 'district-user',
    organizationId: 'org-district-1',
    organizationType: OrganizationType.DISTRICT,
    roles: [UserRole.DISTRICT_ADMIN],
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ComplaintQueryService(
      prismaMock as any,
      dataScopeServiceMock as any,
      slaServiceMock as any,
    );
  });

  describe('findAll with slaStatus filter', () => {
    const createMockComplaint = (id: string, dispatchedAt: Date | null) => ({
      id,
      complaintNo: `TS2025120${id}`,
      status: 'DISPATCHED',
      dispatchedAt,
      deadline: dispatchedAt
        ? new Date(dispatchedAt.getTime() + 5 * 24 * 60 * 60 * 1000)
        : null,
      assignedOrg: { id: 'org-1', name: '铁东分局' },
      transferredOrg: null,
      createdBy: { id: 'user-1', realName: '张三' },
    });

    it('AC6: slaStatus=WARNING only returns WARNING complaints', async () => {
      const complaints = [
        createMockComplaint('1', new Date('2025-12-01')),
        createMockComplaint('2', new Date('2025-12-02')),
        createMockComplaint('3', new Date('2025-12-03')),
      ];

      prismaMock.complaint.findMany.mockResolvedValue(complaints);
      prismaMock.complaint.count.mockResolvedValue(3);

      // Mock SLA statuses: 1 is WARNING, 2 is NORMAL, 3 is OVERDUE
      slaServiceMock.getSlaStatus
        .mockResolvedValueOnce({
          status: SlaStatus.WARNING,
          remainingDays: 1,
          deadline: new Date(),
        })
        .mockResolvedValueOnce({
          status: SlaStatus.NORMAL,
          remainingDays: 4,
          deadline: new Date(),
        })
        .mockResolvedValueOnce({
          status: SlaStatus.OVERDUE,
          remainingDays: -2,
          deadline: new Date(),
        });

      const result = await service.findAll(cityTenant, {
        slaStatus: SlaStatus.WARNING,
      });

      expect(result.items.length).toBe(1);
      result.items.forEach((c) =>
        expect(c.slaInfo?.status).toBe(SlaStatus.WARNING),
      );
    });

    it('AC6: slaStatus=OVERDUE only returns OVERDUE complaints', async () => {
      const complaints = [
        createMockComplaint('1', new Date('2025-11-25')),
        createMockComplaint('2', new Date('2025-11-26')),
        createMockComplaint('3', new Date('2025-12-03')),
      ];

      prismaMock.complaint.findMany.mockResolvedValue(complaints);
      prismaMock.complaint.count.mockResolvedValue(3);

      // Mock SLA statuses: 1 & 2 are OVERDUE, 3 is NORMAL
      slaServiceMock.getSlaStatus
        .mockResolvedValueOnce({
          status: SlaStatus.OVERDUE,
          remainingDays: -5,
          deadline: new Date(),
        })
        .mockResolvedValueOnce({
          status: SlaStatus.OVERDUE,
          remainingDays: -3,
          deadline: new Date(),
        })
        .mockResolvedValueOnce({
          status: SlaStatus.NORMAL,
          remainingDays: 4,
          deadline: new Date(),
        });

      const result = await service.findAll(cityTenant, {
        slaStatus: SlaStatus.OVERDUE,
      });

      expect(result.items.length).toBe(2);
      result.items.forEach((c) =>
        expect(c.slaInfo?.status).toBe(SlaStatus.OVERDUE),
      );
    });

    it('AC6: WARNING results sorted by remainingDays ASC', async () => {
      const complaints = [
        createMockComplaint('1', new Date('2025-12-01')),
        createMockComplaint('2', new Date('2025-12-02')),
        createMockComplaint('3', new Date('2025-12-03')),
      ];

      prismaMock.complaint.findMany.mockResolvedValue(complaints);
      prismaMock.complaint.count.mockResolvedValue(3);

      // All are WARNING with different remaining days
      slaServiceMock.getSlaStatus
        .mockResolvedValueOnce({
          status: SlaStatus.WARNING,
          remainingDays: 2,
          deadline: new Date(),
        })
        .mockResolvedValueOnce({
          status: SlaStatus.WARNING,
          remainingDays: 0,
          deadline: new Date(),
        })
        .mockResolvedValueOnce({
          status: SlaStatus.WARNING,
          remainingDays: 1,
          deadline: new Date(),
        });

      const result = await service.findAll(cityTenant, {
        slaStatus: SlaStatus.WARNING,
      });

      expect(result.items.length).toBe(3);
      // Should be sorted by remainingDays ASC (0, 1, 2)
      expect(result.items[0].slaInfo?.remainingDays).toBe(0);
      expect(result.items[1].slaInfo?.remainingDays).toBe(1);
      expect(result.items[2].slaInfo?.remainingDays).toBe(2);
    });

    it('AC6: OVERDUE results sorted by remainingDays ASC (most overdue first)', async () => {
      const complaints = [
        createMockComplaint('1', new Date('2025-11-25')),
        createMockComplaint('2', new Date('2025-11-26')),
        createMockComplaint('3', new Date('2025-11-27')),
      ];

      prismaMock.complaint.findMany.mockResolvedValue(complaints);
      prismaMock.complaint.count.mockResolvedValue(3);

      // All are OVERDUE with different negative remaining days
      slaServiceMock.getSlaStatus
        .mockResolvedValueOnce({
          status: SlaStatus.OVERDUE,
          remainingDays: -3,
          deadline: new Date(),
        })
        .mockResolvedValueOnce({
          status: SlaStatus.OVERDUE,
          remainingDays: -5,
          deadline: new Date(),
        })
        .mockResolvedValueOnce({
          status: SlaStatus.OVERDUE,
          remainingDays: -1,
          deadline: new Date(),
        });

      const result = await service.findAll(cityTenant, {
        slaStatus: SlaStatus.OVERDUE,
      });

      expect(result.items.length).toBe(3);
      // Should be sorted by remainingDays ASC (-5, -3, -1) = most overdue first
      expect(result.items[0].slaInfo?.remainingDays).toBe(-5);
      expect(result.items[1].slaInfo?.remainingDays).toBe(-3);
      expect(result.items[2].slaInfo?.remainingDays).toBe(-1);
    });
  });

  describe('getSlaStatusCounts', () => {
    const createMockComplaint = (id: string, status: string) => ({
      id,
      complaintNo: `TS2025120${id}`,
      status,
      dispatchedAt: new Date('2025-12-01'),
      deadline: new Date('2025-12-06'),
    });

    it('AC6: returns correct counts for each SLA status', async () => {
      const complaints = [
        createMockComplaint('1', 'DISPATCHED'),
        createMockComplaint('2', 'DISPATCHED'),
        createMockComplaint('3', 'PROCESSING'),
        createMockComplaint('4', 'FEEDBACK_SUBMITTED'),
        createMockComplaint('5', 'DISPATCHED'),
      ];

      prismaMock.complaint.findMany.mockResolvedValue(complaints);

      // Mock varied SLA statuses
      slaServiceMock.getSlaStatus
        .mockResolvedValueOnce({
          status: SlaStatus.WARNING,
          remainingDays: 1,
          deadline: new Date(),
        })
        .mockResolvedValueOnce({
          status: SlaStatus.OVERDUE,
          remainingDays: -2,
          deadline: new Date(),
        })
        .mockResolvedValueOnce({
          status: SlaStatus.NORMAL,
          remainingDays: 4,
          deadline: new Date(),
        })
        .mockResolvedValueOnce({
          status: SlaStatus.COMPLETED,
          remainingDays: 0,
          deadline: new Date(),
        })
        .mockResolvedValueOnce({
          status: SlaStatus.WARNING,
          remainingDays: 2,
          deadline: new Date(),
        });

      const counts = await service.getSlaStatusCounts(cityTenant);

      expect(counts).toEqual({
        warning: 2,
        overdue: 1,
        normal: 1,
        completed: 1,
      });
    });

    it('AC4: district user only sees their org complaints', async () => {
      // District tenant uses buildWhereClause for data isolation
      dataScopeServiceMock.buildWhereClause.mockImplementation(
        (tenant, base) => ({
          ...base,
          assignedOrgId: tenant.organizationId,
        }),
      );

      const districtComplaints = [
        createMockComplaint('1', 'DISPATCHED'),
        createMockComplaint('2', 'PROCESSING'),
      ];

      prismaMock.complaint.findMany.mockResolvedValue(districtComplaints);

      slaServiceMock.getSlaStatus
        .mockResolvedValueOnce({
          status: SlaStatus.WARNING,
          remainingDays: 1,
          deadline: new Date(),
        })
        .mockResolvedValueOnce({
          status: SlaStatus.NORMAL,
          remainingDays: 3,
          deadline: new Date(),
        });

      const counts = await service.getSlaStatusCounts(districtTenant);

      expect(dataScopeServiceMock.buildWhereClause).toHaveBeenCalledWith(
        districtTenant,
        expect.any(Object),
        'assignedOrgId',
      );
      expect(counts).toEqual({
        warning: 1,
        overdue: 0,
        normal: 1,
        completed: 0,
      });
    });

    it('AC5: city user sees all org complaints', async () => {
      // City tenant buildWhereClause returns base without org filter
      dataScopeServiceMock.buildWhereClause.mockImplementation(
        (_tenant, base) => base,
      );

      const allComplaints = [
        createMockComplaint('1', 'DISPATCHED'),
        createMockComplaint('2', 'DISPATCHED'),
        createMockComplaint('3', 'PROCESSING'),
      ];

      prismaMock.complaint.findMany.mockResolvedValue(allComplaints);

      slaServiceMock.getSlaStatus
        .mockResolvedValueOnce({
          status: SlaStatus.OVERDUE,
          remainingDays: -1,
          deadline: new Date(),
        })
        .mockResolvedValueOnce({
          status: SlaStatus.WARNING,
          remainingDays: 2,
          deadline: new Date(),
        })
        .mockResolvedValueOnce({
          status: SlaStatus.NORMAL,
          remainingDays: 4,
          deadline: new Date(),
        });

      const counts = await service.getSlaStatusCounts(cityTenant);

      expect(dataScopeServiceMock.buildWhereClause).toHaveBeenCalledWith(
        cityTenant,
        expect.any(Object),
        'assignedOrgId',
      );
      expect(counts).toEqual({
        warning: 1,
        overdue: 1,
        normal: 1,
        completed: 0,
      });
    });
  });
});
