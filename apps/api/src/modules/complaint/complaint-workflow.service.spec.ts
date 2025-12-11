import { BadRequestException, NotFoundException } from '@nestjs/common';
import { OrganizationType, TenantContext, UserRole } from '@minyisuqiu/shared';
import { ComplaintWorkflowService } from './complaint-workflow.service';
import { WorkflowService } from '../workflow/workflow.service';
import { ComplaintStatus } from '@prisma/client';
import { SatisfactionSuggestion } from './dto/submit-feedback.dto';

describe('ComplaintWorkflowService', () => {
  let service: ComplaintWorkflowService;

  const auditServiceMock = {
    log: jest.fn().mockResolvedValue(undefined),
  };

  const fileStorageServiceMock = {
    saveFile: jest.fn(),
    detectCategory: jest.fn(),
    deleteFile: jest.fn(),
  };

  const attachmentServiceMock = {
    getTotalSize: jest.fn(),
    createMany: jest.fn(),
  };

  const txMock = {
    complaint: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    workflowLog: {
      create: jest.fn(),
    },
    notification: {
      create: jest.fn(),
    },
    organization: {
      findUnique: jest.fn(),
    },
    attachment: {
      create: jest.fn(),
      updateMany: jest.fn(),
    },
  };

  const prismaMock = {
    $transaction: jest.fn(),
    complaint: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
    },
    organization: {
      findUnique: jest.fn(),
    },
  };

  const workflowServiceMock = {
    getNextStatuses: jest.fn(),
    canTransition: jest.fn(),
    ensureTransitionAllowed: jest.fn(),
  } as jest.Mocked<WorkflowService>;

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
    prismaMock.$transaction.mockImplementation(async (callback) => callback(txMock));
    workflowServiceMock.ensureTransitionAllowed.mockImplementation(() => undefined);
    attachmentServiceMock.getTotalSize.mockResolvedValue(0);
    attachmentServiceMock.createMany.mockResolvedValue([]);

    service = new ComplaintWorkflowService(
      prismaMock as any,
      auditServiceMock as any,
      workflowServiceMock as any,
      fileStorageServiceMock as any,
      attachmentServiceMock as any,
    );
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  describe('startProcessing', () => {
    const dispatchedComplaint = {
      id: 'complaint-dispatched',
      complaintNo: 'TS202512070001',
      status: ComplaintStatus.DISPATCHED,
      assignedOrgId: 'org-district-tiedong',
    };

    const updatedComplaint = {
      ...dispatchedComplaint,
      status: ComplaintStatus.PROCESSING,
      complainantName: '张三',
      complainantPhone: '13800138000',
      complainantIdCard: null,
      channel: 'PHONE',
      category: 'TRAFFIC',
      location: null,
      content: '测试投诉内容',
      transferredOrgId: null,
      createdAt: new Date('2025-12-07T08:00:00.000Z'),
    };

    beforeEach(() => {
      prismaMock.complaint.findFirst.mockResolvedValue(dispatchedComplaint as any);
      txMock.complaint.update.mockResolvedValue(updatedComplaint as any);
    });

    it('transitions DISPATCHED complaint to PROCESSING (AC2, AC4)', async () => {
      const result = await service.startProcessing(districtTenant, dispatchedComplaint.id);

      expect(prismaMock.complaint.findFirst).toHaveBeenCalledWith({
        where: {
          id: dispatchedComplaint.id,
          assignedOrgId: districtTenant.organizationId,
        },
        select: expect.objectContaining({
          id: true,
          complaintNo: true,
          status: true,
          assignedOrgId: true,
        }),
      });

      expect(workflowServiceMock.ensureTransitionAllowed).toHaveBeenCalledWith(
        ComplaintStatus.DISPATCHED,
        ComplaintStatus.PROCESSING,
        '非法的状态转换：仅已派发的投诉可开始办理',
      );

      expect(txMock.complaint.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: dispatchedComplaint.id },
          data: { status: ComplaintStatus.PROCESSING },
        }),
      );

      expect(txMock.workflowLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          complaintId: dispatchedComplaint.id,
          fromStatus: ComplaintStatus.DISPATCHED,
          toStatus: ComplaintStatus.PROCESSING,
          action: 'START_PROCESSING',
          comment: '开始办理',
          operatorId: districtTenant.userId,
        }),
      });

      expect(auditServiceMock.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'COMPLAINT_START_PROCESSING',
          resourceId: dispatchedComplaint.id,
          userId: districtTenant.userId,
          details: expect.objectContaining({
            complaintNo: dispatchedComplaint.complaintNo,
            fromStatus: 'DISPATCHED',
            toStatus: 'PROCESSING',
          }),
        }),
      );

      expect(result.status).toBe(ComplaintStatus.PROCESSING);
    });

    it('throws NotFoundException when complaint does not exist (AC6)', async () => {
      prismaMock.complaint.findFirst.mockResolvedValue(null);

      await expect(
        service.startProcessing(districtTenant, 'non-existent'),
      ).rejects.toThrow(NotFoundException);

      await expect(
        service.startProcessing(districtTenant, 'non-existent'),
      ).rejects.toThrow('投诉记录不存在或无权限访问');

      // Reset mock for next test
      prismaMock.complaint.findFirst.mockReset();
    });

    it('throws NotFoundException when complaint not assigned to user org (AC6)', async () => {
      // Complaint exists but belongs to different org
      prismaMock.complaint.findFirst.mockResolvedValueOnce(null);

      const differentTenant: TenantContext = {
        userId: 'other-user',
        organizationId: 'org-district-other',
        organizationType: OrganizationType.DISTRICT,
        roles: [UserRole.DISTRICT_HANDLER],
      };

      await expect(
        service.startProcessing(differentTenant, dispatchedComplaint.id),
      ).rejects.toThrow('投诉记录不存在或无权限访问');

      expect(workflowServiceMock.ensureTransitionAllowed).not.toHaveBeenCalled();
    });

    it('throws BadRequestException for invalid status transition (AC5)', async () => {
      const registeredComplaint = {
        ...dispatchedComplaint,
        status: ComplaintStatus.REGISTERED,
      };
      prismaMock.complaint.findFirst.mockResolvedValueOnce(registeredComplaint as any);
      workflowServiceMock.ensureTransitionAllowed.mockImplementationOnce(() => {
        throw new BadRequestException('非法的状态转换：仅已派发的投诉可开始办理');
      });

      await expect(
        service.startProcessing(districtTenant, registeredComplaint.id),
      ).rejects.toThrow('非法的状态转换：仅已派发的投诉可开始办理');

      expect(txMock.complaint.update).not.toHaveBeenCalled();
    });

    it('throws BadRequestException for ACCEPTED status (AC5)', async () => {
      const acceptedComplaint = {
        ...dispatchedComplaint,
        status: ComplaintStatus.ACCEPTED,
      };
      prismaMock.complaint.findFirst.mockResolvedValueOnce(acceptedComplaint as any);
      workflowServiceMock.ensureTransitionAllowed.mockImplementationOnce(() => {
        throw new BadRequestException('非法的状态转换：仅已派发的投诉可开始办理');
      });

      await expect(
        service.startProcessing(districtTenant, acceptedComplaint.id),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException for PROCESSING status (AC5)', async () => {
      const processingComplaint = {
        ...dispatchedComplaint,
        status: ComplaintStatus.PROCESSING,
      };
      prismaMock.complaint.findFirst.mockResolvedValueOnce(processingComplaint as any);
      workflowServiceMock.ensureTransitionAllowed.mockImplementationOnce(() => {
        throw new BadRequestException('非法的状态转换：仅已派发的投诉可开始办理');
      });

      await expect(
        service.startProcessing(districtTenant, processingComplaint.id),
      ).rejects.toThrow(BadRequestException);
    });

    it('correctly records WorkflowLog with all required fields (AC2)', async () => {
      await service.startProcessing(districtTenant, dispatchedComplaint.id);

      expect(txMock.workflowLog.create).toHaveBeenCalledWith({
        data: {
          complaintId: dispatchedComplaint.id,
          fromStatus: ComplaintStatus.DISPATCHED,
          toStatus: ComplaintStatus.PROCESSING,
          action: 'START_PROCESSING',
          comment: '开始办理',
          operatorId: districtTenant.userId,
        },
      });
    });
  });

  describe('submitFeedback', () => {
    const processingComplaint = {
      id: 'complaint-processing',
      complaintNo: 'TS202512070002',
      status: ComplaintStatus.PROCESSING,
      assignedOrgId: 'org-district-tiedong',
    };

    const updatedComplaint = {
      ...processingComplaint,
      status: ComplaintStatus.FEEDBACK_SUBMITTED,
      handlingProcess: '已调查核实，情况属实。',
      conclusion: '已依法处理。',
      satisfactionSuggestion: 'SATISFIED',
      complainantName: '李四',
      complainantPhone: '13900139000',
      complainantIdCard: null,
      channel: 'PHONE',
      category: 'TRAFFIC',
      location: null,
      content: '测试投诉内容',
      transferredOrgId: null,
      createdAt: new Date('2025-12-07T08:00:00.000Z'),
    };

    const feedbackDto = {
      handlingProcess: '已调查核实，情况属实。经核实，投诉反映的问题确实存在，我局已对相关责任人进行了批评教育，并要求其立即整改。',
      conclusion: '已依法处理。',
      satisfactionSuggestion: SatisfactionSuggestion.SATISFIED,
    };

    const mockFile = (size: number = 1024): Express.Multer.File => ({
      fieldname: 'files',
      originalname: 'evidence.pdf',
      encoding: '7bit',
      mimetype: 'application/pdf',
      size,
      buffer: Buffer.alloc(size),
      stream: null as any,
      destination: '',
      filename: '',
      path: '',
    });

    beforeEach(() => {
      prismaMock.complaint.findFirst.mockResolvedValue(processingComplaint as any);
      txMock.complaint.update.mockResolvedValue(updatedComplaint as any);
      fileStorageServiceMock.detectCategory.mockReturnValue('doc');
      fileStorageServiceMock.saveFile.mockResolvedValue({
        originalName: 'evidence.pdf',
        fileName: 'uuid-evidence.pdf',
        filePath: 'complaints/2025/12/complaint-processing/doc/uuid-evidence.pdf',
        fileSize: 1024,
        mimeType: 'application/pdf',
      });
    });

    it('transitions PROCESSING to FEEDBACK_SUBMITTED (AC7)', async () => {
      const result = await service.submitFeedback(districtTenant, processingComplaint.id, feedbackDto, []);

      expect(workflowServiceMock.ensureTransitionAllowed).toHaveBeenCalledWith(
        ComplaintStatus.PROCESSING,
        ComplaintStatus.FEEDBACK_SUBMITTED,
        '非法的状态转换：仅办理中的投诉可提交反馈',
      );

      expect(txMock.complaint.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: processingComplaint.id },
          data: expect.objectContaining({
            status: ComplaintStatus.FEEDBACK_SUBMITTED,
            handlingProcess: feedbackDto.handlingProcess,
            conclusion: feedbackDto.conclusion,
          }),
        }),
      );

      expect(result.status).toBe(ComplaintStatus.FEEDBACK_SUBMITTED);
    });

    it('creates WorkflowLog record (AC7)', async () => {
      await service.submitFeedback(districtTenant, processingComplaint.id, feedbackDto, []);

      expect(txMock.workflowLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          complaintId: processingComplaint.id,
          fromStatus: ComplaintStatus.PROCESSING,
          toStatus: ComplaintStatus.FEEDBACK_SUBMITTED,
          action: 'SUBMIT_FEEDBACK',
        }),
      });
    });

    it('throws NotFoundException for non-existent complaint (AC11)', async () => {
      prismaMock.complaint.findFirst.mockResolvedValueOnce(null);

      await expect(
        service.submitFeedback(districtTenant, 'non-existent', feedbackDto, []),
      ).rejects.toThrow('投诉记录不存在或无权限访问');
    });

    it('throws NotFoundException when assigned to different org (AC11)', async () => {
      prismaMock.complaint.findFirst.mockResolvedValueOnce(null);

      const differentTenant: TenantContext = {
        userId: 'other-user',
        organizationId: 'org-district-other',
        organizationType: OrganizationType.DISTRICT,
        roles: [UserRole.DISTRICT_HANDLER],
      };

      await expect(
        service.submitFeedback(differentTenant, processingComplaint.id, feedbackDto, []),
      ).rejects.toThrow('投诉记录不存在或无权限访问');
    });

    it('throws BadRequestException for invalid status transition (AC10)', async () => {
      const dispatchedComplaint = {
        ...processingComplaint,
        status: ComplaintStatus.DISPATCHED,
      };
      prismaMock.complaint.findFirst.mockResolvedValueOnce(dispatchedComplaint as any);
      workflowServiceMock.ensureTransitionAllowed.mockImplementationOnce(() => {
        throw new BadRequestException('非法的状态转换：仅办理中的投诉可提交反馈');
      });

      await expect(
        service.submitFeedback(districtTenant, dispatchedComplaint.id, feedbackDto, []),
      ).rejects.toThrow('非法的状态转换：仅办理中的投诉可提交反馈');
    });

    it('throws BadRequestException when total attachment size exceeds 200MB (AC5)', async () => {
      attachmentServiceMock.getTotalSize.mockResolvedValueOnce(190 * 1024 * 1024); // 190MB existing

      const largeFile = mockFile(15 * 1024 * 1024); // 15MB new file

      await expect(
        service.submitFeedback(districtTenant, processingComplaint.id, feedbackDto, [largeFile]),
      ).rejects.toThrow('该投诉附件总大小不能超过200MB');
    });

    it('saves files and creates attachment records (AC7)', async () => {
      const file = mockFile(1024);
      await service.submitFeedback(districtTenant, processingComplaint.id, feedbackDto, [file]);

      expect(fileStorageServiceMock.detectCategory).toHaveBeenCalledWith('application/pdf');
      expect(fileStorageServiceMock.saveFile).toHaveBeenCalledWith(
        file,
        processingComplaint.id,
        'doc',
      );
      expect(attachmentServiceMock.createMany).toHaveBeenCalled();
    });

    it('rejects unsupported file types (AC6)', async () => {
      fileStorageServiceMock.detectCategory.mockReturnValueOnce(null);

      const exeFile: Express.Multer.File = {
        ...mockFile(),
        mimetype: 'application/x-executable',
        originalname: 'malware.exe',
      };

      await expect(
        service.submitFeedback(districtTenant, processingComplaint.id, feedbackDto, [exeFile]),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('reviewComplaint', () => {
    const feedbackSubmittedComplaint = {
      id: 'complaint-id-feedback',
      complaintNo: 'TS202512070001',
      status: ComplaintStatus.FEEDBACK_SUBMITTED,
      assignedOrg: {
        id: 'org-district-tiedong',
        name: '铁东分局',
      },
    };

    const approveDto = {
      approved: true,
      comment: '材料齐全，同意办结',
    };

    const returnDto = {
      approved: false,
      returnReason: '证据材料不足，请补充现场照片和当事人笔录',
    };

    beforeEach(() => {
      jest.clearAllMocks();
    });

    it('审核通过 - 正常情况 (AC4)', async () => {
      prismaMock.complaint.findUnique.mockResolvedValueOnce(feedbackSubmittedComplaint as any);
      txMock.complaint.update.mockResolvedValueOnce({
        ...feedbackSubmittedComplaint,
        status: ComplaintStatus.REVIEW_APPROVED,
      } as any);

      const result = await service.reviewComplaint(cityTenant, feedbackSubmittedComplaint.id, approveDto);

      expect(prismaMock.complaint.findUnique).toHaveBeenCalledWith({
        where: { id: feedbackSubmittedComplaint.id },
        select: {
          id: true,
          complaintNo: true,
          status: true,
          assignedOrg: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      });

      expect(txMock.complaint.update).toHaveBeenCalledWith({
        where: { id: feedbackSubmittedComplaint.id },
        data: { status: ComplaintStatus.REVIEW_APPROVED },
        select: expect.any(Object),
      });

      expect(txMock.workflowLog.create).toHaveBeenCalledWith({
        data: {
          complaintId: feedbackSubmittedComplaint.id,
          fromStatus: ComplaintStatus.FEEDBACK_SUBMITTED,
          toStatus: ComplaintStatus.REVIEW_APPROVED,
          action: 'REVIEW_APPROVE',
          comment: '材料齐全，同意办结',
          operatorId: cityTenant.userId,
        },
      });

      expect(txMock.notification.create).not.toHaveBeenCalled();
      expect(auditServiceMock.log).toHaveBeenCalled();
      expect(result.status).toBe(ComplaintStatus.REVIEW_APPROVED);
    });

    it('退回重办 - 正常情况 (AC5)', async () => {
      prismaMock.complaint.findUnique.mockResolvedValueOnce(feedbackSubmittedComplaint as any);
      txMock.complaint.update.mockResolvedValueOnce({
        ...feedbackSubmittedComplaint,
        status: ComplaintStatus.RETURNED,
      } as any);

      const result = await service.reviewComplaint(cityTenant, feedbackSubmittedComplaint.id, returnDto);

      expect(txMock.complaint.update).toHaveBeenCalledWith({
        where: { id: feedbackSubmittedComplaint.id },
        data: { status: ComplaintStatus.RETURNED },
        select: expect.any(Object),
      });

      expect(txMock.workflowLog.create).toHaveBeenCalledWith({
        data: {
          complaintId: feedbackSubmittedComplaint.id,
          fromStatus: ComplaintStatus.FEEDBACK_SUBMITTED,
          toStatus: ComplaintStatus.RETURNED,
          action: 'RETURN',
          comment: `退回重办：${returnDto.returnReason}`,
          operatorId: cityTenant.userId,
        },
      });

      expect(result.status).toBe(ComplaintStatus.RETURNED);
    });

    it('退回时发送通知 (AC6)', async () => {
      prismaMock.complaint.findUnique.mockResolvedValueOnce(feedbackSubmittedComplaint as any);
      txMock.complaint.update.mockResolvedValueOnce({
        ...feedbackSubmittedComplaint,
        status: ComplaintStatus.RETURNED,
      } as any);

      await service.reviewComplaint(cityTenant, feedbackSubmittedComplaint.id, returnDto);

      expect(txMock.notification.create).toHaveBeenCalledWith({
        data: {
          type: 'FEEDBACK_RETURNED',
          title: '反馈已退回',
          content: `投诉 ${feedbackSubmittedComplaint.complaintNo} 反馈已退回：${returnDto.returnReason}`,
          targetOrgId: feedbackSubmittedComplaint.assignedOrg.id,
          relatedId: feedbackSubmittedComplaint.id,
        },
      });
    });

    it('throws NotFoundException when complaint does not exist (AC10)', async () => {
      prismaMock.complaint.findUnique.mockResolvedValueOnce(null);

      await expect(
        service.reviewComplaint(cityTenant, 'non-existent-id', approveDto),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws BadRequestException when status is not FEEDBACK_SUBMITTED (AC10)', async () => {
      const processingComplaint = {
        ...feedbackSubmittedComplaint,
        status: ComplaintStatus.PROCESSING,
      };
      prismaMock.complaint.findUnique.mockResolvedValueOnce(processingComplaint as any);

      await expect(
        service.reviewComplaint(cityTenant, processingComplaint.id, approveDto),
      ).rejects.toThrow('投诉状态必须为已反馈才能审核');
    });
  });

  describe('completeComplaint', () => {
    const reviewApprovedComplaint = {
      id: 'complaint-id-approved',
      complaintNo: 'TS202512070003',
      status: ComplaintStatus.REVIEW_APPROVED,
      deadline: new Date('2025-12-12T17:00:00.000Z'),
      assignedOrg: {
        id: 'org-district-tiedong',
        name: '铁东分局',
      },
    };

    const completeDto = {
      satisfaction: 'SATISFIED' as const,
      comment: '投诉人对处理结果表示满意',
    };

    const unsatisfiedDto = {
      satisfaction: 'UNSATISFIED' as const,
      comment: '投诉人对结果不满意',
    };

    beforeEach(() => {
      jest.clearAllMocks();
    });

    it('办结成功 - 满意 (AC4)', async () => {
      prismaMock.complaint.findUnique.mockResolvedValueOnce(reviewApprovedComplaint as any);
      txMock.complaint.updateMany.mockResolvedValueOnce({ count: 1 });
      txMock.complaint.findUniqueOrThrow.mockResolvedValueOnce({
        ...reviewApprovedComplaint,
        status: ComplaintStatus.COMPLETED,
        satisfaction: 'SATISFIED',
        completedAt: new Date('2025-12-07T08:00:00.000Z'),
        isOverdue: false,
      } as any);

      const result = await service.completeComplaint(cityTenant, reviewApprovedComplaint.id, completeDto);

      expect(prismaMock.complaint.findUnique).toHaveBeenCalledWith({
        where: { id: reviewApprovedComplaint.id },
        select: {
          id: true,
          complaintNo: true,
          status: true,
          deadline: true,
          assignedOrg: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      });

      expect(txMock.complaint.updateMany).toHaveBeenCalledWith({
        where: { id: reviewApprovedComplaint.id, status: ComplaintStatus.REVIEW_APPROVED },
        data: {
          status: ComplaintStatus.COMPLETED,
          completedAt: expect.any(Date),
          satisfaction: 'SATISFIED',
          isOverdue: false,
        },
      });

      expect(result.status).toBe(ComplaintStatus.COMPLETED);
    });

    it('办结成功 - 不满意 (AC4)', async () => {
      prismaMock.complaint.findUnique.mockResolvedValueOnce(reviewApprovedComplaint as any);
      txMock.complaint.updateMany.mockResolvedValueOnce({ count: 1 });
      txMock.complaint.findUniqueOrThrow.mockResolvedValueOnce({
        ...reviewApprovedComplaint,
        status: ComplaintStatus.COMPLETED,
        satisfaction: 'UNSATISFIED',
        completedAt: new Date('2025-12-07T08:00:00.000Z'),
        isOverdue: false,
      } as any);

      const result = await service.completeComplaint(cityTenant, reviewApprovedComplaint.id, unsatisfiedDto);

      expect(txMock.complaint.updateMany).toHaveBeenCalledWith({
        where: { id: reviewApprovedComplaint.id, status: ComplaintStatus.REVIEW_APPROVED },
        data: {
          status: ComplaintStatus.COMPLETED,
          completedAt: expect.any(Date),
          satisfaction: 'UNSATISFIED',
          isOverdue: false,
        },
      });

      expect(result.status).toBe(ComplaintStatus.COMPLETED);
    });

    it('超期标记 - completedAt >= deadline (AC5)', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2025-12-13T10:00:00.000Z'));

      const overdueComplaint = {
        ...reviewApprovedComplaint,
        deadline: new Date('2025-12-12T17:00:00.000Z'),
      };
      prismaMock.complaint.findUnique.mockResolvedValueOnce(overdueComplaint as any);
      txMock.complaint.updateMany.mockResolvedValueOnce({ count: 1 });
      txMock.complaint.findUniqueOrThrow.mockResolvedValueOnce({
        ...overdueComplaint,
        status: ComplaintStatus.COMPLETED,
        satisfaction: 'SATISFIED',
        completedAt: new Date('2025-12-13T10:00:00.000Z'),
        isOverdue: true,
      } as any);

      await service.completeComplaint(cityTenant, overdueComplaint.id, completeDto);

      expect(txMock.complaint.updateMany).toHaveBeenCalledWith({
        where: { id: overdueComplaint.id, status: ComplaintStatus.REVIEW_APPROVED },
        data: {
          status: ComplaintStatus.COMPLETED,
          completedAt: expect.any(Date),
          satisfaction: 'SATISFIED',
          isOverdue: true,
        },
      });
    });

    it('未超期办结 - completedAt < deadline (AC5)', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2025-12-07T08:00:00.000Z'));

      prismaMock.complaint.findUnique.mockResolvedValueOnce(reviewApprovedComplaint as any);
      txMock.complaint.updateMany.mockResolvedValueOnce({ count: 1 });
      txMock.complaint.findUniqueOrThrow.mockResolvedValueOnce({
        ...reviewApprovedComplaint,
        status: ComplaintStatus.COMPLETED,
        satisfaction: 'SATISFIED',
        completedAt: new Date('2025-12-07T08:00:00.000Z'),
        isOverdue: false,
      } as any);

      await service.completeComplaint(cityTenant, reviewApprovedComplaint.id, completeDto);

      expect(txMock.complaint.updateMany).toHaveBeenCalledWith({
        where: { id: reviewApprovedComplaint.id, status: ComplaintStatus.REVIEW_APPROVED },
        data: {
          status: ComplaintStatus.COMPLETED,
          completedAt: expect.any(Date),
          satisfaction: 'SATISFIED',
          isOverdue: false,
        },
      });
    });

    it('WorkflowLog 记录 (AC4)', async () => {
      prismaMock.complaint.findUnique.mockResolvedValueOnce(reviewApprovedComplaint as any);
      txMock.complaint.updateMany.mockResolvedValueOnce({ count: 1 });
      txMock.complaint.findUniqueOrThrow.mockResolvedValueOnce({
        ...reviewApprovedComplaint,
        status: ComplaintStatus.COMPLETED,
      } as any);

      await service.completeComplaint(cityTenant, reviewApprovedComplaint.id, completeDto);

      expect(txMock.workflowLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          complaintId: reviewApprovedComplaint.id,
          fromStatus: ComplaintStatus.REVIEW_APPROVED,
          toStatus: ComplaintStatus.COMPLETED,
          action: 'COMPLETE',
          operatorId: cityTenant.userId,
        }),
      });
    });

    it('办结通知 - 向分县局发送通知 (AC6)', async () => {
      prismaMock.complaint.findUnique.mockResolvedValueOnce(reviewApprovedComplaint as any);
      txMock.complaint.updateMany.mockResolvedValueOnce({ count: 1 });
      txMock.complaint.findUniqueOrThrow.mockResolvedValueOnce({
        ...reviewApprovedComplaint,
        status: ComplaintStatus.COMPLETED,
      } as any);

      await service.completeComplaint(cityTenant, reviewApprovedComplaint.id, completeDto);

      expect(txMock.notification.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          type: 'COMPLAINT_COMPLETED',
          title: '投诉已办结',
          targetOrgId: reviewApprovedComplaint.assignedOrg.id,
          relatedId: reviewApprovedComplaint.id,
        }),
      });
    });

    it('throws NotFoundException when complaint does not exist (AC10)', async () => {
      prismaMock.complaint.findUnique.mockResolvedValueOnce(null);

      await expect(
        service.completeComplaint(cityTenant, 'non-existent-id', completeDto),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws BadRequestException when status is not REVIEW_APPROVED (AC10)', async () => {
      const processingComplaint = {
        ...reviewApprovedComplaint,
        status: ComplaintStatus.PROCESSING,
      };
      prismaMock.complaint.findUnique.mockResolvedValueOnce(processingComplaint as any);

      await expect(
        service.completeComplaint(cityTenant, processingComplaint.id, completeDto),
      ).rejects.toThrow('只有审核通过状态的投诉才能办结');
    });

    it('throws BadRequestException for FEEDBACK_SUBMITTED status (AC10)', async () => {
      const feedbackSubmittedComplaint = {
        ...reviewApprovedComplaint,
        status: ComplaintStatus.FEEDBACK_SUBMITTED,
      };
      prismaMock.complaint.findUnique.mockResolvedValueOnce(feedbackSubmittedComplaint as any);

      await expect(
        service.completeComplaint(cityTenant, feedbackSubmittedComplaint.id, completeDto),
      ).rejects.toThrow('只有审核通过状态的投诉才能办结');
    });

    it('审计日志记录 (AC4)', async () => {
      prismaMock.complaint.findUnique.mockResolvedValueOnce(reviewApprovedComplaint as any);
      txMock.complaint.updateMany.mockResolvedValueOnce({ count: 1 });
      txMock.complaint.findUniqueOrThrow.mockResolvedValueOnce({
        ...reviewApprovedComplaint,
        status: ComplaintStatus.COMPLETED,
      } as any);

      await service.completeComplaint(cityTenant, reviewApprovedComplaint.id, completeDto);

      expect(auditServiceMock.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'COMPLAINT_COMPLETE',
          resourceType: 'complaint',
          resourceId: reviewApprovedComplaint.id,
          userId: cityTenant.userId,
          details: expect.objectContaining({
            complaintNo: reviewApprovedComplaint.complaintNo,
            fromStatus: 'REVIEW_APPROVED',
            toStatus: 'COMPLETED',
            satisfaction: 'SATISFIED',
          }),
        }),
      );
    });
  });

  // ============================================
  // Story 6.1: 移交部门办理流程测试
  // ============================================

  describe('startTransferProcessing (AC4, AC6, AC8, AC10)', () => {
    const transferTenant: TenantContext = {
      userId: 'transfer-user-1',
      organizationId: 'org-transfer-ducha',
      organizationType: OrganizationType.TRANSFER,
      roles: [UserRole.TRANSFER_HANDLER],
    };

    const transferredComplaint = {
      id: 'complaint-transferred-1',
      complaintNo: 'TS202512090001',
      status: ComplaintStatus.TRANSFERRED,
      transferredOrgId: 'org-transfer-ducha',
    };

    it('正常转换 TRANSFERRED → TRANSFER_PROCESSING (AC4)', async () => {
      prismaMock.complaint.findFirst.mockResolvedValueOnce(transferredComplaint as any);
      txMock.complaint.update.mockResolvedValueOnce({
        ...transferredComplaint,
        status: ComplaintStatus.TRANSFER_PROCESSING,
      } as any);

      const result = await service.startTransferProcessing(transferTenant, transferredComplaint.id);

      expect(result.status).toBe(ComplaintStatus.TRANSFER_PROCESSING);
      expect(txMock.workflowLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            complaintId: transferredComplaint.id,
            fromStatus: ComplaintStatus.TRANSFERRED,
            toStatus: ComplaintStatus.TRANSFER_PROCESSING,
            action: 'TRANSFER_START',
          }),
        }),
      );
    });

    it('数据隔离 - 其他部门无法访问 (AC6)', async () => {
      prismaMock.complaint.findFirst.mockResolvedValueOnce(null);

      const otherTenant: TenantContext = {
        ...transferTenant,
        organizationId: 'org-transfer-other',
      };

      await expect(
        service.startTransferProcessing(otherTenant, transferredComplaint.id),
      ).rejects.toThrow(NotFoundException);
    });

    it('非 TRANSFERRED 状态拒绝开始办理 (AC10)', async () => {
      const processingComplaint = {
        ...transferredComplaint,
        status: ComplaintStatus.TRANSFER_PROCESSING,
      };
      prismaMock.complaint.findFirst.mockResolvedValueOnce(processingComplaint as any);
      workflowServiceMock.ensureTransitionAllowed.mockImplementationOnce(() => {
        throw new BadRequestException('非法的状态转换');
      });

      await expect(
        service.startTransferProcessing(transferTenant, processingComplaint.id),
      ).rejects.toThrow(BadRequestException);
    });

    it('审计日志记录 (AC4)', async () => {
      prismaMock.complaint.findFirst.mockResolvedValueOnce(transferredComplaint as any);
      txMock.complaint.update.mockResolvedValueOnce({
        ...transferredComplaint,
        status: ComplaintStatus.TRANSFER_PROCESSING,
      } as any);

      await service.startTransferProcessing(transferTenant, transferredComplaint.id);

      expect(auditServiceMock.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'COMPLAINT_TRANSFER_START',
          resourceType: 'complaint',
          resourceId: transferredComplaint.id,
          userId: transferTenant.userId,
        }),
      );
    });
  });

  describe('submitTransferFeedback (AC5, AC6, AC9, AC10)', () => {
    const transferTenant: TenantContext = {
      userId: 'transfer-user-1',
      organizationId: 'org-transfer-ducha',
      organizationType: OrganizationType.TRANSFER,
      roles: [UserRole.TRANSFER_HANDLER],
    };

    const processingComplaint = {
      id: 'complaint-transfer-processing-1',
      complaintNo: 'TS202512090002',
      status: ComplaintStatus.TRANSFER_PROCESSING,
      transferredOrgId: 'org-transfer-ducha',
    };

    const feedbackDto = {
      feedbackContent: '已完成督察调查，情况属实',
    };

    it('正常转换 TRANSFER_PROCESSING → TRANSFER_FEEDBACK (AC5)', async () => {
      prismaMock.complaint.findFirst.mockResolvedValueOnce(processingComplaint as any);
      txMock.complaint.update.mockResolvedValueOnce({
        ...processingComplaint,
        status: ComplaintStatus.TRANSFER_FEEDBACK,
        transferFeedbackContent: feedbackDto.feedbackContent,
      } as any);

      const result = await service.submitTransferFeedback(
        transferTenant,
        processingComplaint.id,
        feedbackDto,
      );

      expect(result.status).toBe(ComplaintStatus.TRANSFER_FEEDBACK);
      expect(txMock.workflowLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            complaintId: processingComplaint.id,
            fromStatus: ComplaintStatus.TRANSFER_PROCESSING,
            toStatus: ComplaintStatus.TRANSFER_FEEDBACK,
            action: 'TRANSFER_FEEDBACK',
          }),
        }),
      );
    });

    it('向市局发送通知 (AC5)', async () => {
      prismaMock.complaint.findFirst.mockResolvedValueOnce(processingComplaint as any);
      txMock.complaint.update.mockResolvedValueOnce({
        ...processingComplaint,
        status: ComplaintStatus.TRANSFER_FEEDBACK,
      } as any);

      await service.submitTransferFeedback(transferTenant, processingComplaint.id, feedbackDto);

      expect(txMock.notification.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            type: 'TRANSFER_FEEDBACK_SUBMITTED',
            targetOrgId: null, // 市局
          }),
        }),
      );
    });

    it('带附件ID提交反馈', async () => {
      prismaMock.complaint.findFirst.mockResolvedValueOnce(processingComplaint as any);
      txMock.complaint.update.mockResolvedValueOnce({
        ...processingComplaint,
        status: ComplaintStatus.TRANSFER_FEEDBACK,
      } as any);
      txMock.attachment.updateMany.mockResolvedValueOnce({ count: 2 });

      const feedbackWithAttachments = {
        ...feedbackDto,
        attachmentIds: ['attachment-1', 'attachment-2'],
      };

      await service.submitTransferFeedback(
        transferTenant,
        processingComplaint.id,
        feedbackWithAttachments,
      );

      expect(txMock.attachment.updateMany).toHaveBeenCalledWith({
        where: { id: { in: feedbackWithAttachments.attachmentIds } },
        data: { complaintId: processingComplaint.id },
      });
    });

    it('数据隔离 - 其他部门无法访问 (AC6)', async () => {
      prismaMock.complaint.findFirst.mockResolvedValueOnce(null);

      const otherTenant: TenantContext = {
        ...transferTenant,
        organizationId: 'org-transfer-other',
      };

      await expect(
        service.submitTransferFeedback(otherTenant, processingComplaint.id, feedbackDto),
      ).rejects.toThrow(NotFoundException);
    });

    it('非 TRANSFER_PROCESSING 状态拒绝提交反馈 (AC10)', async () => {
      const transferredComplaint = {
        ...processingComplaint,
        status: ComplaintStatus.TRANSFERRED,
      };
      prismaMock.complaint.findFirst.mockResolvedValueOnce(transferredComplaint as any);
      workflowServiceMock.ensureTransitionAllowed.mockImplementationOnce(() => {
        throw new BadRequestException('非法的状态转换');
      });

      await expect(
        service.submitTransferFeedback(transferTenant, transferredComplaint.id, feedbackDto),
      ).rejects.toThrow(BadRequestException);
    });

    it('审计日志记录 (AC5)', async () => {
      prismaMock.complaint.findFirst.mockResolvedValueOnce(processingComplaint as any);
      txMock.complaint.update.mockResolvedValueOnce({
        ...processingComplaint,
        status: ComplaintStatus.TRANSFER_FEEDBACK,
      } as any);

      await service.submitTransferFeedback(transferTenant, processingComplaint.id, feedbackDto);

      expect(auditServiceMock.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'COMPLAINT_TRANSFER_FEEDBACK',
          resourceType: 'complaint',
          resourceId: processingComplaint.id,
          userId: transferTenant.userId,
          details: expect.objectContaining({
            feedbackContent: feedbackDto.feedbackContent,
          }),
        }),
      );
    });
  });

  // ============================================
  // Story 6.2: 市局审核移交反馈并办结测试
  // ============================================

  describe('completeTransfer (AC4, AC5, AC6, AC8)', () => {
    const transferFeedbackComplaint = {
      id: 'complaint-transfer-feedback-1',
      complaintNo: 'TS202512090003',
      status: ComplaintStatus.TRANSFER_FEEDBACK,
      transferredOrgId: 'org-transfer-ducha',
      transferredOrg: {
        id: 'org-transfer-ducha',
        name: '督察部门',
      },
    };

    const completeDto = {
      comment: '移交投诉处理完毕，同意办结',
    };

    it('正常办结 TRANSFER_FEEDBACK → TRANSFER_COMPLETED (AC4)', async () => {
      prismaMock.complaint.findUnique.mockResolvedValueOnce(transferFeedbackComplaint as any);
      txMock.complaint.update.mockResolvedValueOnce({
        ...transferFeedbackComplaint,
        status: ComplaintStatus.TRANSFER_COMPLETED,
        completedAt: new Date('2025-12-07T08:00:00.000Z'),
      } as any);

      const result = await service.completeTransfer(cityTenant, transferFeedbackComplaint.id, completeDto);

      expect(result.status).toBe(ComplaintStatus.TRANSFER_COMPLETED);
      expect(txMock.complaint.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: transferFeedbackComplaint.id },
          data: expect.objectContaining({
            status: ComplaintStatus.TRANSFER_COMPLETED,
            completedAt: expect.any(Date),
          }),
        }),
      );
    });

    it('记录 completedAt 时间 (AC4)', async () => {
      prismaMock.complaint.findUnique.mockResolvedValueOnce(transferFeedbackComplaint as any);
      txMock.complaint.update.mockResolvedValueOnce({
        ...transferFeedbackComplaint,
        status: ComplaintStatus.TRANSFER_COMPLETED,
        completedAt: new Date('2025-12-07T08:00:00.000Z'),
      } as any);

      await service.completeTransfer(cityTenant, transferFeedbackComplaint.id, completeDto);

      expect(txMock.complaint.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            completedAt: expect.any(Date),
          }),
        }),
      );
    });

    it('记录 WorkflowLog (AC4)', async () => {
      prismaMock.complaint.findUnique.mockResolvedValueOnce(transferFeedbackComplaint as any);
      txMock.complaint.update.mockResolvedValueOnce({
        ...transferFeedbackComplaint,
        status: ComplaintStatus.TRANSFER_COMPLETED,
      } as any);

      await service.completeTransfer(cityTenant, transferFeedbackComplaint.id, completeDto);

      expect(txMock.workflowLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          complaintId: transferFeedbackComplaint.id,
          fromStatus: ComplaintStatus.TRANSFER_FEEDBACK,
          toStatus: ComplaintStatus.TRANSFER_COMPLETED,
          action: 'TRANSFER_COMPLETE',
          comment: completeDto.comment,
          operatorId: cityTenant.userId,
        }),
      });
    });

    it('向移交部门发送通知 (AC5)', async () => {
      prismaMock.complaint.findUnique.mockResolvedValueOnce(transferFeedbackComplaint as any);
      txMock.complaint.update.mockResolvedValueOnce({
        ...transferFeedbackComplaint,
        status: ComplaintStatus.TRANSFER_COMPLETED,
      } as any);

      await service.completeTransfer(cityTenant, transferFeedbackComplaint.id, completeDto);

      expect(txMock.notification.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          type: 'TRANSFER_COMPLETED',
          title: '移交投诉已办结',
          content: `投诉 ${transferFeedbackComplaint.complaintNo} 已办结`,
          targetOrgId: transferFeedbackComplaint.transferredOrgId,
          relatedId: transferFeedbackComplaint.id,
        }),
      });
    });

    it('非 TRANSFER_FEEDBACK 状态拒绝办结 (AC6)', async () => {
      const transferredComplaint = {
        ...transferFeedbackComplaint,
        status: ComplaintStatus.TRANSFERRED,
      };
      prismaMock.complaint.findUnique.mockResolvedValueOnce(transferredComplaint as any);
      workflowServiceMock.ensureTransitionAllowed.mockImplementationOnce(() => {
        throw new BadRequestException('非法的状态转换：仅移交已反馈的投诉可办结');
      });

      await expect(
        service.completeTransfer(cityTenant, transferredComplaint.id, completeDto),
      ).rejects.toThrow('非法的状态转换：仅移交已反馈的投诉可办结');
    });

    it('已办结状态不可再操作 (AC8)', async () => {
      const completedComplaint = {
        ...transferFeedbackComplaint,
        status: ComplaintStatus.TRANSFER_COMPLETED,
      };
      prismaMock.complaint.findUnique.mockResolvedValueOnce(completedComplaint as any);

      await expect(
        service.completeTransfer(cityTenant, completedComplaint.id, completeDto),
      ).rejects.toThrow('移交投诉已办结，不可再次操作');
    });

    it('投诉不存在时抛出 NotFoundException', async () => {
      prismaMock.complaint.findUnique.mockResolvedValueOnce(null);

      await expect(
        service.completeTransfer(cityTenant, 'non-existent-id', completeDto),
      ).rejects.toThrow(NotFoundException);
    });

    it('不带审核意见时使用默认注释', async () => {
      prismaMock.complaint.findUnique.mockResolvedValueOnce(transferFeedbackComplaint as any);
      txMock.complaint.update.mockResolvedValueOnce({
        ...transferFeedbackComplaint,
        status: ComplaintStatus.TRANSFER_COMPLETED,
      } as any);

      await service.completeTransfer(cityTenant, transferFeedbackComplaint.id, {});

      expect(txMock.workflowLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          comment: '移交投诉已办结',
        }),
      });
    });

    it('记录审计日志 (AC4)', async () => {
      prismaMock.complaint.findUnique.mockResolvedValueOnce(transferFeedbackComplaint as any);
      txMock.complaint.update.mockResolvedValueOnce({
        ...transferFeedbackComplaint,
        status: ComplaintStatus.TRANSFER_COMPLETED,
      } as any);

      await service.completeTransfer(cityTenant, transferFeedbackComplaint.id, completeDto);

      expect(auditServiceMock.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'COMPLAINT_TRANSFER_COMPLETE',
          resourceType: 'complaint',
          resourceId: transferFeedbackComplaint.id,
          userId: cityTenant.userId,
          details: expect.objectContaining({
            complaintNo: transferFeedbackComplaint.complaintNo,
            fromStatus: 'TRANSFER_FEEDBACK',
            toStatus: 'TRANSFER_COMPLETED',
            comment: completeDto.comment,
            transferredOrgId: transferFeedbackComplaint.transferredOrgId,
            transferredOrgName: transferFeedbackComplaint.transferredOrg.name,
          }),
        }),
      );
    });

    it('TRANSFER_PROCESSING 状态无法直接办结 (AC6)', async () => {
      const processingComplaint = {
        ...transferFeedbackComplaint,
        status: ComplaintStatus.TRANSFER_PROCESSING,
      };
      prismaMock.complaint.findUnique.mockResolvedValueOnce(processingComplaint as any);
      workflowServiceMock.ensureTransitionAllowed.mockImplementationOnce(() => {
        throw new BadRequestException('非法的状态转换');
      });

      await expect(
        service.completeTransfer(cityTenant, processingComplaint.id, completeDto),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
