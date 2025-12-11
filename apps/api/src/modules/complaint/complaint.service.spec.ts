import { UnauthorizedException } from '@nestjs/common';
import {
  ComplaintCategory,
  ComplaintChannel,
  OrganizationType,
  TenantContext,
  UserRole,
} from '@minyisuqiu/shared';
import { ComplaintService } from './complaint.service';
import { CreateComplaintDto } from './dto/create-complaint.dto';
import { BatchDispatchDto } from './dto/batch-dispatch.dto';

describe('ComplaintService', () => {
  let service: ComplaintService;

  const auditServiceMock = {
    log: jest.fn().mockResolvedValue(undefined),
  };

  const txMock = {
    complaint: {
      count: jest.fn(),
      create: jest.fn(),
    },
    workflowLog: {
      create: jest.fn(),
    },
  };

  const prismaMock = {
    $transaction: jest.fn(),
  };

  // Mock for sub-services
  const queryServiceMock = {
    findAll: jest.fn(),
    findOne: jest.fn(),
    getSlaStatusCounts: jest.fn(),
  };

  const workflowServiceMock = {
    startProcessing: jest.fn(),
    acceptComplaint: jest.fn(),
    transferComplaint: jest.fn(),
  };

  const dispatchServiceMock = {
    batchDispatch: jest.fn(),
  };

  const tenant: TenantContext = {
    userId: 'city-user',
    organizationId: 'org-city',
    organizationType: OrganizationType.CITY,
    roles: [UserRole.CITY_ADMIN],
  };

  const dto: CreateComplaintDto = {
    complainantName: '张三',
    complainantPhone: '13800138000',
    complainantIdCard: '123456789012345',
    channel: ComplaintChannel.PHONE,
    category: ComplaintCategory.TRAFFIC,
    location: '铁东区胜利路',
    content: '测试投诉详情，至少包含十个字符。',
  };

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2025-12-03T08:00:00.000Z'));
    txMock.complaint.count.mockResolvedValue(0);
    const baseComplaint = {
      id: 'complaint-1',
      complainantName: dto.complainantName,
      complainantPhone: dto.complainantPhone,
      complainantIdCard: dto.complainantIdCard,
      location: dto.location,
      content: dto.content,
      status: 'REGISTERED',
      assignedOrgId: tenant.organizationId,
      transferredOrgId: null,
      createdAt: new Date('2025-12-03T08:00:00.000Z'),
    };
    txMock.complaint.create.mockImplementation(async ({ data }) => ({
      ...baseComplaint,
      complaintNo: data.complaintNo,
      channel: data.channel,
      category: data.category,
    }));
    txMock.workflowLog.create.mockResolvedValue(undefined);
    prismaMock.$transaction.mockImplementation(async (callback) => callback(txMock));

    service = new ComplaintService(
      prismaMock as any,
      auditServiceMock as any,
      queryServiceMock as any,
      workflowServiceMock as any,
      dispatchServiceMock as any,
    );
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('creates a complaint with generated complaintNo and writes logs', async () => {
      const complaint = await service.create(tenant, dto);

      expect(txMock.complaint.count).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            createdAt: expect.objectContaining({
              gte: expect.any(Date),
              lt: expect.any(Date),
            }),
          }),
        }),
      );
      expect(txMock.complaint.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            complaintNo: 'TS202512030001',
            assignedOrgId: tenant.organizationId,
            createdById: tenant.userId,
          }),
          select: expect.any(Object),
        }),
      );
      expect(txMock.workflowLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            complaintId: complaint.id,
            operatorId: tenant.userId,
            action: 'create',
          }),
        }),
      );
      expect(auditServiceMock.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'COMPLAINT_CREATE',
          resourceId: complaint.id,
          userId: tenant.userId,
        }),
      );
      expect(complaint.complaintNo).toBe('TS202512030001');
      expect(complaint.status).toBe('REGISTERED');
    });

    it('throws UnauthorizedException when tenant context is missing', async () => {
      await expect(service.create(undefined, dto)).rejects.toThrow(UnauthorizedException);
      expect(txMock.complaint.create).not.toHaveBeenCalled();
    });

    it('increments complaintNo when there are existing complaints on the same day', async () => {
      txMock.complaint.count.mockResolvedValueOnce(12);

      const complaint = await service.create(tenant, dto);

      expect(txMock.complaint.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            complaintNo: 'TS202512030013',
          }),
        }),
      );
      expect(complaint.complaintNo).toBe('TS202512030013');
    });
  });

  describe('delegation methods', () => {
    describe('startProcessing', () => {
      it('delegates to workflowService.startProcessing', async () => {
        const mockResult = { id: 'complaint-1', status: 'PROCESSING' };
        workflowServiceMock.startProcessing.mockResolvedValue(mockResult);

        const result = await service.startProcessing(tenant, 'complaint-1');

        expect(workflowServiceMock.startProcessing).toHaveBeenCalledWith(tenant, 'complaint-1');
        expect(result).toEqual(mockResult);
      });
    });

    describe('acceptComplaint', () => {
      it('delegates to workflowService.acceptComplaint', async () => {
        const mockResult = { id: 'complaint-1', status: 'ACCEPTED' };
        workflowServiceMock.acceptComplaint.mockResolvedValue(mockResult);

        const result = await service.acceptComplaint(tenant, 'complaint-1');

        expect(workflowServiceMock.acceptComplaint).toHaveBeenCalledWith(tenant, 'complaint-1');
        expect(result).toEqual(mockResult);
      });
    });

    describe('transferComplaint', () => {
      it('delegates to workflowService.transferComplaint', async () => {
        const transferDto = { transferredOrgId: 'org-transfer', reason: '移交原因' };
        const mockResult = { id: 'complaint-1', status: 'TRANSFERRED' };
        workflowServiceMock.transferComplaint.mockResolvedValue(mockResult);

        const result = await service.transferComplaint(tenant, 'complaint-1', transferDto);

        expect(workflowServiceMock.transferComplaint).toHaveBeenCalledWith(
          tenant,
          'complaint-1',
          transferDto,
        );
        expect(result).toEqual(mockResult);
      });
    });

    describe('batchDispatch', () => {
      it('delegates to dispatchService.batchDispatch', async () => {
        const batchDto: BatchDispatchDto = {
          complaintIds: ['c1', 'c2'],
          organizationId: 'org-district',
          notes: '派发备注',
        };
        const mockResult = { successCount: 2, failedCount: 0, errors: [] };
        dispatchServiceMock.batchDispatch.mockResolvedValue(mockResult);

        const result = await service.batchDispatch(tenant, batchDto, tenant.userId);

        expect(dispatchServiceMock.batchDispatch).toHaveBeenCalledWith(
          tenant,
          batchDto,
          tenant.userId,
        );
        expect(result).toEqual(mockResult);
      });
    });

    describe('findAll', () => {
      it('delegates to queryService.findAll', async () => {
        const queryDto = { page: 1, pageSize: 10 };
        const mockResult = { data: [], total: 0 };
        queryServiceMock.findAll.mockResolvedValue(mockResult);

        const result = await service.findAll(tenant, queryDto as any);

        expect(queryServiceMock.findAll).toHaveBeenCalledWith(tenant, queryDto);
        expect(result).toEqual(mockResult);
      });
    });

    describe('findOne', () => {
      it('delegates to queryService.findOne', async () => {
        const mockResult = { id: 'complaint-1', complaintNo: 'TS001' };
        queryServiceMock.findOne.mockResolvedValue(mockResult);

        const result = await service.findOne(tenant, 'complaint-1');

        expect(queryServiceMock.findOne).toHaveBeenCalledWith(tenant, 'complaint-1');
        expect(result).toEqual(mockResult);
      });
    });

    describe('getSlaStatusCounts', () => {
      it('delegates to queryService.getSlaStatusCounts', async () => {
        const mockResult = { normal: 5, warning: 2, overdue: 1 };
        queryServiceMock.getSlaStatusCounts.mockResolvedValue(mockResult);

        const result = await service.getSlaStatusCounts(tenant);

        expect(queryServiceMock.getSlaStatusCounts).toHaveBeenCalledWith(tenant);
        expect(result).toEqual(mockResult);
      });
    });
  });
});
