/**
 * ExtensionService Unit Tests
 *
 * AC3: 测试创建延期申请
 * AC4: 测试表单验证（预计完成时间早于deadline）
 * AC6: 测试同意延期申请
 * AC7: 测试拒绝延期申请
 * AC12: 测试数据隔离
 */
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { OrganizationType, TenantContext, UserRole } from '@minyisuqiu/shared';
import { ExtensionService } from './extension.service';
import { WorkflowService } from '../workflow/workflow.service';
import { ComplaintStatus, ExtensionRequestStatus, UserStatus } from '@prisma/client';

describe('ExtensionService', () => {
  let service: ExtensionService;

  const auditServiceMock = {
    log: jest.fn().mockResolvedValue(undefined),
  };

  const txMock = {
    complaint: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    extensionRequest: {
      create: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    workflowLog: {
      create: jest.fn(),
    },
    notification: {
      create: jest.fn(),
      createMany: jest.fn(),
    },
    user: {
      findMany: jest.fn(),
    },
  };

  const prismaMock = {
    $transaction: jest.fn(),
    complaint: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
    },
    extensionRequest: {
      findFirst: jest.fn(),
    },
  };

  const workflowServiceMock = {
    ensureTransitionAllowed: jest.fn(),
  } as unknown as jest.Mocked<WorkflowService>;

  const districtTenant: TenantContext = {
    userId: 'district-user-1',
    organizationId: 'org-district-tiedong',
    organizationType: OrganizationType.DISTRICT,
    roles: [UserRole.DISTRICT_HANDLER],
  };

  const cityTenant: TenantContext = {
    userId: 'city-user',
    organizationId: 'org-city',
    organizationType: OrganizationType.CITY,
    roles: [UserRole.CITY_ADMIN],
  };

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2025-12-07T08:00:00.000Z'));
    txMock.workflowLog.create.mockResolvedValue(undefined);
    txMock.notification.create.mockResolvedValue(undefined);
    txMock.notification.createMany.mockResolvedValue({ count: 1 });
    txMock.user.findMany.mockResolvedValue([{ id: 'city-user-1' }]);
    prismaMock.$transaction.mockImplementation(async (callback) => callback(txMock));
    workflowServiceMock.ensureTransitionAllowed.mockImplementation(() => undefined);

    service = new ExtensionService(
      prismaMock as any,
      auditServiceMock as any,
      workflowServiceMock as any,
    );
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  describe('createExtension', () => {
    const processingComplaint = {
      id: 'complaint-processing',
      complaintNo: 'TS202512070001',
      status: ComplaintStatus.PROCESSING,
      deadline: new Date('2025-12-12T17:00:00.000Z'),
      assignedOrgId: 'org-district-tiedong',
    };

    const extensionDto = {
      reason: '该投诉涉及多个部门协调，需要更多时间调查核实情况，请求延期处理',
      expectedDeadline: '2025-12-19T17:00:00.000Z',
    };

    const updatedComplaint = {
      ...processingComplaint,
      status: ComplaintStatus.EXTENSION_PENDING,
    };

    beforeEach(() => {
      prismaMock.complaint.findFirst.mockResolvedValue(processingComplaint as any);
      txMock.complaint.update.mockResolvedValue(updatedComplaint as any);
      txMock.extensionRequest.create.mockResolvedValue({ id: 'ext-1' });
    });

    it('creates extension request and updates complaint status (AC3)', async () => {
      const result = await service.createExtension(
        districtTenant,
        processingComplaint.id,
        extensionDto,
      );

      expect(prismaMock.complaint.findFirst).toHaveBeenCalledWith({
        where: {
          id: processingComplaint.id,
          assignedOrgId: districtTenant.organizationId,
        },
        select: expect.objectContaining({
          id: true,
          complaintNo: true,
          status: true,
          deadline: true,
        }),
      });

      expect(workflowServiceMock.ensureTransitionAllowed).toHaveBeenCalledWith(
        ComplaintStatus.PROCESSING,
        ComplaintStatus.EXTENSION_PENDING,
        '非法的状态转换：仅办理中的投诉可申请延期',
      );

      expect(txMock.complaint.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: processingComplaint.id },
          data: { status: ComplaintStatus.EXTENSION_PENDING },
        }),
      );

      expect(txMock.extensionRequest.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          complaintId: processingComplaint.id,
          reason: extensionDto.reason,
          expectedDeadline: new Date(extensionDto.expectedDeadline),
          status: ExtensionRequestStatus.PENDING,
          requesterId: districtTenant.userId,
        }),
      });

      expect(result.status).toBe(ComplaintStatus.EXTENSION_PENDING);
    });

    it('creates WorkflowLog record (AC3)', async () => {
      await service.createExtension(districtTenant, processingComplaint.id, extensionDto);

      expect(txMock.workflowLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          complaintId: processingComplaint.id,
          fromStatus: ComplaintStatus.PROCESSING,
          toStatus: ComplaintStatus.EXTENSION_PENDING,
          action: 'REQUEST_EXTENSION',
          operatorId: districtTenant.userId,
        }),
      });
    });

    it('sends notification to city bureau users (AC3)', async () => {
      await service.createExtension(districtTenant, processingComplaint.id, extensionDto);

      expect(txMock.user.findMany).toHaveBeenCalledWith({
        where: {
          role: { in: [UserRole.CITY_ADMIN, UserRole.CITY_OPERATOR] },
          status: UserStatus.ACTIVE,
        },
        select: { id: true },
      });

      expect(txMock.notification.createMany).toHaveBeenCalled();
    });

    it('throws NotFoundException for non-existent complaint (AC12)', async () => {
      prismaMock.complaint.findFirst.mockResolvedValueOnce(null);

      await expect(
        service.createExtension(districtTenant, 'non-existent', extensionDto),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws NotFoundException message for non-existent complaint (AC12)', async () => {
      prismaMock.complaint.findFirst.mockResolvedValueOnce(null);

      await expect(
        service.createExtension(districtTenant, 'non-existent', extensionDto),
      ).rejects.toThrow('投诉不存在或无权限访问');
    });

    it('throws NotFoundException when complaint belongs to different org (AC12)', async () => {
      prismaMock.complaint.findFirst.mockResolvedValueOnce(null);

      const differentTenant: TenantContext = {
        userId: 'other-user',
        organizationId: 'org-district-other',
        organizationType: OrganizationType.DISTRICT,
        roles: [UserRole.DISTRICT_HANDLER],
      };

      await expect(
        service.createExtension(differentTenant, processingComplaint.id, extensionDto),
      ).rejects.toThrow('投诉不存在或无权限访问');
    });

    it('throws BadRequestException when expectedDeadline is before current deadline (AC4)', async () => {
      const earlyDeadlineDto = {
        reason: '该投诉涉及多个部门协调，需要更多时间调查核实情况，请求延期处理',
        expectedDeadline: '2025-12-10T17:00:00.000Z', // Before current deadline
      };

      await expect(
        service.createExtension(districtTenant, processingComplaint.id, earlyDeadlineDto),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.createExtension(districtTenant, processingComplaint.id, earlyDeadlineDto),
      ).rejects.toThrow('预计完成时间必须晚于当前截止日期');
    });

    it('throws BadRequestException for invalid status transition', async () => {
      const dispatchedComplaint = {
        ...processingComplaint,
        status: ComplaintStatus.DISPATCHED,
      };
      prismaMock.complaint.findFirst.mockResolvedValueOnce(dispatchedComplaint as any);
      workflowServiceMock.ensureTransitionAllowed.mockImplementationOnce(() => {
        throw new BadRequestException('非法的状态转换：仅办理中的投诉可申请延期');
      });

      await expect(
        service.createExtension(districtTenant, dispatchedComplaint.id, extensionDto),
      ).rejects.toThrow('非法的状态转换：仅办理中的投诉可申请延期');
    });

    it('logs audit record (AC3)', async () => {
      await service.createExtension(districtTenant, processingComplaint.id, extensionDto);

      expect(auditServiceMock.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'EXTENSION_REQUEST',
          resourceType: 'complaint',
          resourceId: processingComplaint.id,
          userId: districtTenant.userId,
          details: expect.objectContaining({
            complaintNo: processingComplaint.complaintNo,
            reason: extensionDto.reason,
          }),
        }),
      );
    });
  });

  describe('approveExtension', () => {
    const pendingComplaint = {
      id: 'complaint-pending',
      complaintNo: 'TS202512070002',
      status: ComplaintStatus.EXTENSION_PENDING,
      deadline: new Date('2025-12-12T17:00:00.000Z'),
      assignedOrgId: 'org-district-tiedong',
    };

    const pendingRequest = {
      id: 'ext-1',
      expectedDeadline: new Date('2025-12-19T17:00:00.000Z'),
      requesterId: 'district-user-1',
    };

    const updatedComplaint = {
      ...pendingComplaint,
      status: ComplaintStatus.PROCESSING,
      deadline: pendingRequest.expectedDeadline,
    };

    beforeEach(() => {
      prismaMock.complaint.findUnique.mockResolvedValue(pendingComplaint as any);
      prismaMock.extensionRequest.findFirst.mockResolvedValue(pendingRequest as any);
      txMock.complaint.update.mockResolvedValue(updatedComplaint as any);
      txMock.extensionRequest.update.mockResolvedValue({ ...pendingRequest, status: 'APPROVED' });
    });

    it('approves extension and updates deadline (AC6)', async () => {
      const result = await service.approveExtension(cityTenant, pendingComplaint.id);

      expect(workflowServiceMock.ensureTransitionAllowed).toHaveBeenCalledWith(
        ComplaintStatus.EXTENSION_PENDING,
        ComplaintStatus.PROCESSING,
        '非法的状态转换：仅延期审批中的投诉可进行审批',
      );

      expect(txMock.complaint.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: pendingComplaint.id },
          data: {
            status: ComplaintStatus.PROCESSING,
            deadline: pendingRequest.expectedDeadline,
          },
        }),
      );

      expect(txMock.extensionRequest.update).toHaveBeenCalledWith({
        where: { id: pendingRequest.id },
        data: {
          status: ExtensionRequestStatus.APPROVED,
          approverId: cityTenant.userId,
        },
      });

      expect(result.status).toBe(ComplaintStatus.PROCESSING);
    });

    it('creates WorkflowLog record (AC6)', async () => {
      await service.approveExtension(cityTenant, pendingComplaint.id);

      expect(txMock.workflowLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          complaintId: pendingComplaint.id,
          fromStatus: ComplaintStatus.EXTENSION_PENDING,
          toStatus: ComplaintStatus.PROCESSING,
          action: 'APPROVE_EXTENSION',
          comment: '延期申请已同意',
          operatorId: cityTenant.userId,
        }),
      });
    });

    it('sends notification to requester (AC6)', async () => {
      await service.approveExtension(cityTenant, pendingComplaint.id);

      expect(txMock.notification.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          type: 'EXTENSION_RESULT',
          title: '延期申请已同意',
          targetUserId: pendingRequest.requesterId,
          relatedId: pendingComplaint.id,
        }),
      });
    });

    it('throws NotFoundException for non-existent complaint', async () => {
      prismaMock.complaint.findUnique.mockResolvedValueOnce(null);

      await expect(
        service.approveExtension(cityTenant, 'non-existent'),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws BadRequestException when no pending extension request', async () => {
      prismaMock.extensionRequest.findFirst.mockResolvedValueOnce(null);

      await expect(
        service.approveExtension(cityTenant, pendingComplaint.id),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException message when no pending extension request', async () => {
      prismaMock.extensionRequest.findFirst.mockResolvedValueOnce(null);

      await expect(
        service.approveExtension(cityTenant, pendingComplaint.id),
      ).rejects.toThrow('未找到待审批的延期申请');
    });
  });

  describe('rejectExtension', () => {
    const pendingComplaint = {
      id: 'complaint-pending',
      complaintNo: 'TS202512070003',
      status: ComplaintStatus.EXTENSION_PENDING,
      deadline: new Date('2025-12-12T17:00:00.000Z'),
      assignedOrgId: 'org-district-tiedong',
    };

    const pendingRequest = {
      id: 'ext-2',
      requesterId: 'district-user-1',
    };

    const rejectDto = {
      reason: '延期原因不充分，请抓紧时间处理',
    };

    const updatedComplaint = {
      ...pendingComplaint,
      status: ComplaintStatus.PROCESSING,
      // deadline remains unchanged
    };

    beforeEach(() => {
      prismaMock.complaint.findUnique.mockResolvedValue(pendingComplaint as any);
      prismaMock.extensionRequest.findFirst.mockResolvedValue(pendingRequest as any);
      txMock.complaint.update.mockResolvedValue(updatedComplaint as any);
      txMock.extensionRequest.update.mockResolvedValue({
        ...pendingRequest,
        status: 'REJECTED',
        rejectionReason: rejectDto.reason,
      });
    });

    it('rejects extension without changing deadline (AC7)', async () => {
      const result = await service.rejectExtension(cityTenant, pendingComplaint.id, rejectDto);

      expect(txMock.complaint.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: pendingComplaint.id },
          data: { status: ComplaintStatus.PROCESSING },
        }),
      );

      expect(txMock.extensionRequest.update).toHaveBeenCalledWith({
        where: { id: pendingRequest.id },
        data: {
          status: ExtensionRequestStatus.REJECTED,
          rejectionReason: rejectDto.reason,
          approverId: cityTenant.userId,
        },
      });

      expect(result.status).toBe(ComplaintStatus.PROCESSING);
    });

    it('creates WorkflowLog with rejection reason (AC7)', async () => {
      await service.rejectExtension(cityTenant, pendingComplaint.id, rejectDto);

      expect(txMock.workflowLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          complaintId: pendingComplaint.id,
          fromStatus: ComplaintStatus.EXTENSION_PENDING,
          toStatus: ComplaintStatus.PROCESSING,
          action: 'REJECT_EXTENSION',
          comment: expect.stringContaining(rejectDto.reason),
          operatorId: cityTenant.userId,
        }),
      });
    });

    it('sends notification with rejection reason (AC7)', async () => {
      await service.rejectExtension(cityTenant, pendingComplaint.id, rejectDto);

      expect(txMock.notification.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          type: 'EXTENSION_RESULT',
          title: '延期申请已拒绝',
          content: expect.stringContaining(rejectDto.reason),
          targetUserId: pendingRequest.requesterId,
          relatedId: pendingComplaint.id,
        }),
      });
    });

    it('logs audit record with rejection reason (AC7)', async () => {
      await service.rejectExtension(cityTenant, pendingComplaint.id, rejectDto);

      expect(auditServiceMock.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'EXTENSION_REJECTED',
          details: expect.objectContaining({
            rejectionReason: rejectDto.reason,
          }),
        }),
      );
    });
  });

  describe('findPendingByComplaintId', () => {
    beforeEach(() => {
      prismaMock.complaint.findUnique = jest.fn().mockResolvedValue({
        id: 'complaint-1',
        assignedOrgId: 'org-1',
      });
    });

    it('returns pending extension request with requester info (AC5)', async () => {
      const pendingRequest = {
        id: 'ext-1',
        complaintId: 'complaint-1',
        reason: '需要更多时间',
        expectedDeadline: new Date('2025-12-19'),
        status: ExtensionRequestStatus.PENDING,
        requester: {
          id: 'user-1',
          realName: '张三',
          organizationId: 'org-1',
        },
      };

      prismaMock.extensionRequest.findFirst.mockResolvedValue(pendingRequest as any);

      const result = await service.findPendingByComplaintId(cityTenant, 'complaint-1');

      expect(prismaMock.extensionRequest.findFirst).toHaveBeenCalledWith({
        where: {
          complaintId: 'complaint-1',
          status: ExtensionRequestStatus.PENDING,
        },
        include: {
          requester: {
            select: {
              id: true,
              realName: true,
              organizationId: true,
            },
          },
        },
      });

      expect(result).toEqual(pendingRequest);
    });

    it('returns null when no pending request exists', async () => {
      prismaMock.extensionRequest.findFirst.mockResolvedValue(null);

      const result = await service.findPendingByComplaintId(cityTenant, 'complaint-1');

      expect(result).toBeNull();
    });
  });
});
