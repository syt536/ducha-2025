/**
 * ComplaintWorkflowService - 投诉工作流服务
 *
 * 处理投诉状态转换：开始办理、受理、移交、提交反馈
 * 派发功能已拆分至 ComplaintDispatchService
 */
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { TenantContext } from '@minyisuqiu/shared';
import {
  Prisma,
  ComplaintStatus as PrismaComplaintStatus,
  SatisfactionSuggestion as PrismaSatisfactionSuggestion,
} from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { WorkflowService } from '../workflow/workflow.service';
import { TransferComplaintDto } from './dto/transfer-complaint.dto';
import { SubmitFeedbackDto } from './dto/submit-feedback.dto';
import { ReviewComplaintDto } from './dto/review-complaint.dto';
import { CompleteComplaintDto } from './dto/complete-complaint.dto';
import { TransferFeedbackDto } from './dto/transfer-feedback.dto';
import { TransferCompleteDto } from './dto/transfer-complete.dto';
import { CREATED_COMPLAINT_SELECT } from './complaint.utils';
import { FileStorageService } from '../file/file-storage.service';
import { AttachmentService } from '../file/attachment.service';

@Injectable()
export class ComplaintWorkflowService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly workflowService: WorkflowService,
    private readonly fileStorageService: FileStorageService,
    private readonly attachmentService: AttachmentService,
  ) {}

  /**
   * 开始办理投诉 (分县局用户)
   * 仅被派发投诉的责任单位可执行此操作
   */
  async startProcessing(tenant: TenantContext, id: string) {
    const complaint = await this.prisma.complaint.findFirst({
      where: {
        id,
        assignedOrgId: tenant.organizationId,
      },
      select: {
        id: true,
        complaintNo: true,
        status: true,
        assignedOrgId: true,
      },
    });

    if (!complaint) {
      throw new NotFoundException('投诉记录不存在或无权限访问');
    }

    this.workflowService.ensureTransitionAllowed(
      complaint.status,
      PrismaComplaintStatus.PROCESSING,
      '非法的状态转换：仅已派发的投诉可开始办理',
    );

    const { updatedComplaint } = await this.prisma.$transaction(
      async (tx) => {
        const updated = await tx.complaint.update({
          where: { id },
          data: { status: PrismaComplaintStatus.PROCESSING },
          select: CREATED_COMPLAINT_SELECT,
        });

        await tx.workflowLog.create({
          data: {
            complaintId: id,
            fromStatus: complaint.status,
            toStatus: PrismaComplaintStatus.PROCESSING,
            action: 'START_PROCESSING',
            comment: '开始办理',
            operatorId: tenant.userId,
          },
        });

        return { updatedComplaint: updated };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    await this.auditService.log({
      action: 'COMPLAINT_START_PROCESSING',
      resourceType: 'complaint',
      resourceId: id,
      userId: tenant.userId,
      details: {
        complaintNo: complaint.complaintNo,
        fromStatus: 'DISPATCHED',
        toStatus: 'PROCESSING',
      },
    });

    return updatedComplaint;
  }

  /**
   * 受理投诉
   */
  async acceptComplaint(tenant: TenantContext, id: string) {
    const { updatedComplaint, originalComplaint } =
      await this.prisma.$transaction(
        async (tx) => {
          const complaint = await tx.complaint.findUnique({
            where: { id },
            select: {
              id: true,
              complaintNo: true,
              status: true,
              assignedOrgId: true,
            },
          });

          if (!complaint) {
            throw new NotFoundException('投诉不存在');
          }

          this.workflowService.ensureTransitionAllowed(
            complaint.status,
            PrismaComplaintStatus.ACCEPTED,
            '投诉状态不允许受理',
          );

          const updateResult = await tx.complaint.updateMany({
            where: { id, status: PrismaComplaintStatus.REGISTERED },
            data: { status: PrismaComplaintStatus.ACCEPTED },
          });

          if (updateResult.count === 0) {
            throw new BadRequestException('投诉状态不允许受理');
          }

          const updated = await tx.complaint.findUnique({
            where: { id },
            select: CREATED_COMPLAINT_SELECT,
          });

          await tx.workflowLog.create({
            data: {
              complaintId: id,
              fromStatus: complaint.status,
              toStatus: PrismaComplaintStatus.ACCEPTED,
              action: '受理投诉',
              comment: '受理投诉',
              operatorId: tenant.userId,
            },
          });

          return { updatedComplaint: updated!, originalComplaint: complaint };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );

    await this.auditService.log({
      action: 'COMPLAINT_ACCEPT',
      resourceType: 'complaint',
      resourceId: id,
      userId: tenant.userId,
      details: {
        complaintNo: originalComplaint.complaintNo,
        fromStatus: 'REGISTERED',
        toStatus: 'ACCEPTED',
      },
    });

    return updatedComplaint;
  }

  /**
   * 移交投诉
   */
  async transferComplaint(
    tenant: TenantContext,
    id: string,
    dto: TransferComplaintDto,
  ) {
    const complaint = await this.prisma.complaint.findUnique({
      where: { id },
      select: { id: true, complaintNo: true, status: true, assignedOrgId: true },
    });

    if (!complaint) {
      throw new NotFoundException('投诉不存在');
    }

    this.workflowService.ensureTransitionAllowed(
      complaint.status,
      PrismaComplaintStatus.TRANSFERRED,
      '投诉状态不允许移交',
    );

    const transferDept = await this.prisma.organization.findUnique({
      where: { id: dto.transferredOrgId },
      select: { id: true, name: true, type: true },
    });

    if (!transferDept) {
      throw new BadRequestException('移交部门不存在');
    }

    if (transferDept.type !== 'TRANSFER') {
      throw new BadRequestException('只能移交至督察、法制或纪检部门');
    }

    const { updatedComplaint } = await this.prisma.$transaction(
      async (tx) => {
        const updated = await tx.complaint.update({
          where: { id },
          data: {
            status: PrismaComplaintStatus.TRANSFERRED,
            transferredOrgId: dto.transferredOrgId,
            transferReason: dto.reason,
          },
          select: {
            ...CREATED_COMPLAINT_SELECT,
            transferReason: true,
            transferredOrg: { select: { id: true, name: true } },
          },
        });

        await tx.workflowLog.create({
          data: {
            complaintId: id,
            fromStatus: complaint.status,
            toStatus: PrismaComplaintStatus.TRANSFERRED,
            action: 'transfer',
            comment: `移交投诉至${transferDept.name}: ${dto.reason}`,
            operatorId: tenant.userId,
          },
        });

        await tx.notification.create({
          data: {
            type: 'TRANSFER_RECEIVED',
            title: '投诉移交通知',
            content: `投诉 ${complaint.complaintNo} 已移交至您的部门,请及时处理`,
            targetOrgId: dto.transferredOrgId,
            relatedId: id,
          },
        });

        return { updatedComplaint: updated };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    await this.auditService.log({
      action: 'COMPLAINT_TRANSFER',
      resourceType: 'complaint',
      resourceId: id,
      userId: tenant.userId,
      details: {
        complaintNo: complaint.complaintNo,
        fromStatus: 'REGISTERED',
        toStatus: 'TRANSFERRED',
        transferredOrgId: dto.transferredOrgId,
        transferredOrgName: transferDept.name,
        transferReason: dto.reason,
      },
    });

    return updatedComplaint;
  }

  /**
   * 提交办理反馈 (分县局用户)
   * AC7, AC8, AC10, AC11
   */
  async submitFeedback(
    tenant: TenantContext,
    id: string,
    dto: SubmitFeedbackDto,
    files: Express.Multer.File[],
  ) {
    let savedFiles: { filePath: string; originalName: string; fileSize: number; mimeType: string }[] = [];
    // AC11: 数据隔离校验
    const complaint = await this.prisma.complaint.findFirst({
      where: {
        id,
        assignedOrgId: tenant.organizationId,
      },
      select: {
        id: true,
        complaintNo: true,
        status: true,
        assignedOrgId: true,
      },
    });

    if (!complaint) {
      throw new NotFoundException('投诉记录不存在或无权限访问');
    }

    // AC10: 状态转换验证
    this.workflowService.ensureTransitionAllowed(
      complaint.status,
      PrismaComplaintStatus.FEEDBACK_SUBMITTED,
      '非法的状态转换：仅办理中的投诉可提交反馈',
    );

    // AC5: 验证累计附件大小
    if (files.length > 0) {
      const currentSize = await this.attachmentService.getTotalSize(id);
      const newSize = files.reduce((sum, f) => sum + f.size, 0);
      const maxTotal = 200 * 1024 * 1024; // 200MB
      if (currentSize + newSize > maxTotal) {
        throw new BadRequestException('该投诉附件总大小不能超过200MB');
      }
    }

    try {
      // 保存文件并准备附件数据
      savedFiles = await Promise.all(
        files.map(async (file) => {
          const category = this.fileStorageService.detectCategory(file.mimetype);
          if (!category) {
            throw new BadRequestException(
              `不支持的文件类型: ${file.originalname}`,
            );
          }
          return this.fileStorageService.saveFile(file, id, category);
        }),
      );

      const { updatedComplaint } = await this.prisma.$transaction(
        async (tx) => {
          // 更新投诉状态和反馈字段
          const updated = await tx.complaint.update({
            where: { id },
            data: {
              status: PrismaComplaintStatus.FEEDBACK_SUBMITTED,
              handlingProcess: dto.handlingProcess,
              conclusion: dto.conclusion,
              satisfactionSuggestion: dto.satisfactionSuggestion
                ? (dto.satisfactionSuggestion as PrismaSatisfactionSuggestion)
                : null,
            },
            select: CREATED_COMPLAINT_SELECT,
          });

          // 创建附件记录
          if (savedFiles.length > 0) {
            await this.attachmentService.createMany(
              savedFiles.map((f) => ({
                complaintId: id,
                fileName: f.originalName,
                fileType: f.mimeType,
                fileSize: f.fileSize,
                filePath: f.filePath,
                uploaderId: tenant.userId,
              })),
              tx,
            );
          }

          // 创建WorkflowLog
          await tx.workflowLog.create({
            data: {
              complaintId: id,
              fromStatus: complaint.status,
              toStatus: PrismaComplaintStatus.FEEDBACK_SUBMITTED,
              action: 'SUBMIT_FEEDBACK',
              comment: '提交办理反馈',
              operatorId: tenant.userId,
            },
          });

          // 创建通知给市局
          await tx.notification.create({
            data: {
              type: 'FEEDBACK_SUBMITTED',
              title: '办理反馈已提交',
              content: `投诉 ${complaint.complaintNo} 已提交办理反馈,请及时审核`,
              targetOrgId: null, // 市局收到
              relatedId: id,
            },
          });

          return { updatedComplaint: updated };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );

      await this.auditService.log({
        action: 'COMPLAINT_SUBMIT_FEEDBACK',
        resourceType: 'complaint',
        resourceId: id,
        userId: tenant.userId,
        details: {
          complaintNo: complaint.complaintNo,
          fromStatus: 'PROCESSING',
          toStatus: 'FEEDBACK_SUBMITTED',
          filesCount: savedFiles.length,
        },
      });

      return updatedComplaint;
    } catch (error) {
      // 回滚已保存到磁盘的文件，避免孤儿文件
      if (savedFiles.length > 0) {
        await Promise.all(
          savedFiles.map((file) =>
            this.fileStorageService.deleteFile(file.filePath).catch(() => undefined),
          ),
        );
      }
      throw error;
    }
  }

  /**
   * 审核反馈 (市局用户)
   * AC4, AC5, AC6, AC8, AC9, AC10
   */
  async reviewComplaint(
    tenant: TenantContext,
    id: string,
    dto: ReviewComplaintDto,
  ) {
    // AC10: 数据隔离校验 - 投诉必须存在
    const complaint = await this.prisma.complaint.findUnique({
      where: { id },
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

    if (!complaint) {
      throw new NotFoundException('投诉记录不存在');
    }

    // AC10: 状态转换验证 - 只允许已反馈状态的投诉被审核
    if (complaint.status !== PrismaComplaintStatus.FEEDBACK_SUBMITTED) {
      throw new BadRequestException('投诉状态必须为已反馈才能审核');
    }

    // 确定目标状态
    const targetStatus = dto.approved
      ? PrismaComplaintStatus.REVIEW_APPROVED
      : PrismaComplaintStatus.RETURNED;

    // 验证状态转换是否允许
    this.workflowService.ensureTransitionAllowed(
      complaint.status,
      targetStatus,
      `非法的状态转换：${complaint.status} -> ${targetStatus}`,
    );

    const { updatedComplaint } = await this.prisma.$transaction(
      async (tx) => {
        // AC4, AC5: 更新投诉状态
        const updated = await tx.complaint.update({
          where: { id },
          data: { status: targetStatus },
          select: CREATED_COMPLAINT_SELECT,
        });

        // AC4, AC5: 记录 WorkflowLog
        await tx.workflowLog.create({
          data: {
            complaintId: id,
            fromStatus: complaint.status,
            toStatus: targetStatus,
            action: dto.approved ? 'REVIEW_APPROVE' : 'RETURN',
            comment: dto.approved
              ? dto.comment || '审核通过'
              : `退回重办：${dto.returnReason}`,
            operatorId: tenant.userId,
          },
        });

        // AC6: 退回通知 - 向分县局发送通知
        if (!dto.approved && complaint.assignedOrg) {
          await tx.notification.create({
            data: {
              type: 'FEEDBACK_RETURNED',
              title: '反馈已退回',
              content: `投诉 ${complaint.complaintNo} 反馈已退回：${dto.returnReason}`,
              targetOrgId: complaint.assignedOrg.id,
              relatedId: id,
            },
          });
        }

        return { updatedComplaint: updated };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    // 审计日志
    await this.auditService.log({
      action: dto.approved ? 'COMPLAINT_REVIEW_APPROVE' : 'COMPLAINT_RETURN',
      resourceType: 'complaint',
      resourceId: id,
      userId: tenant.userId,
      details: {
        complaintNo: complaint.complaintNo,
        fromStatus: 'FEEDBACK_SUBMITTED',
        toStatus: dto.approved ? 'REVIEW_APPROVED' : 'RETURNED',
        comment: dto.comment,
        returnReason: dto.returnReason,
      },
    });

    return updatedComplaint;
  }

  /**
   * 办结投诉 (市局用户)
   * AC4, AC5, AC6, AC8, AC10
   */
  async completeComplaint(
    tenant: TenantContext,
    id: string,
    dto: CompleteComplaintDto,
  ) {
    // AC10: 投诉必须存在
    const complaint = await this.prisma.complaint.findUnique({
      where: { id },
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

    if (!complaint) {
      throw new NotFoundException('投诉记录不存在');
    }

    // AC10: 状态校验 - 只允许审核通过状态的投诉被办结
    if (complaint.status !== PrismaComplaintStatus.REVIEW_APPROVED) {
      throw new BadRequestException('只有审核通过状态的投诉才能办结');
    }

    // 验证状态转换是否允许
    this.workflowService.ensureTransitionAllowed(
      complaint.status,
      PrismaComplaintStatus.COMPLETED,
      `非法的状态转换：${complaint.status} -> COMPLETED`,
    );

    const now = new Date();
    // AC5: 超期状态标记 - 办结时计算 isOverdue
    const isOverdue = complaint.deadline
      ? now >= complaint.deadline
      : false;

    const { updatedComplaint } = await this.prisma.$transaction(
      async (tx) => {
        // AC4: 更新投诉状态为已办结（带状态条件，避免并发覆盖）
        const updateResult = await tx.complaint.updateMany({
          where: { id, status: PrismaComplaintStatus.REVIEW_APPROVED },
          data: {
            status: PrismaComplaintStatus.COMPLETED,
            completedAt: now,
            satisfaction: dto.satisfaction,
            isOverdue,
          },
        });

        if (updateResult.count === 0) {
          throw new BadRequestException('只有审核通过状态的投诉才能办结');
        }

        const updated = await tx.complaint.findUniqueOrThrow({
          where: { id },
          select: CREATED_COMPLAINT_SELECT,
        });

        // AC4: 记录 WorkflowLog
        await tx.workflowLog.create({
          data: {
            complaintId: id,
            fromStatus: complaint.status,
            toStatus: PrismaComplaintStatus.COMPLETED,
            action: 'COMPLETE',
            comment: dto.comment
              ? `办结投诉：${dto.comment}，满意度：${dto.satisfaction === 'SATISFIED' ? '满意' : '不满意'}${isOverdue ? '（超期）' : ''}`
              : `办结投诉，满意度：${dto.satisfaction === 'SATISFIED' ? '满意' : '不满意'}${isOverdue ? '（超期）' : ''}`,
            operatorId: tenant.userId,
          },
        });

        // AC6: 办结通知 - 向分县局发送站内通知
        if (complaint.assignedOrg) {
          await tx.notification.create({
            data: {
              type: 'COMPLAINT_COMPLETED',
              title: '投诉已办结',
              content: `投诉 ${complaint.complaintNo} 已办结（办结时间：${now.toISOString()}），满意度：${dto.satisfaction === 'SATISFIED' ? '满意' : '不满意'}`,
              targetOrgId: complaint.assignedOrg.id,
              relatedId: id,
            },
          });
        }

        return { updatedComplaint: updated };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    // 审计日志
    await this.auditService.log({
      action: 'COMPLAINT_COMPLETE',
      resourceType: 'complaint',
      resourceId: id,
      userId: tenant.userId,
      details: {
        complaintNo: complaint.complaintNo,
        fromStatus: 'REVIEW_APPROVED',
        toStatus: 'COMPLETED',
        satisfaction: dto.satisfaction,
        comment: dto.comment,
        isOverdue,
      },
    });

    return updatedComplaint;
  }

  /**
   * 开始移交办理 (移交部门用户)
   * AC4: 状态 TRANSFERRED → TRANSFER_PROCESSING
   * AC6: 数据隔离 - 仅 transferredOrgId 匹配的用户可操作
   */
  async startTransferProcessing(tenant: TenantContext, id: string) {
    // AC6: 数据隔离 - 验证投诉属于当前移交部门
    const complaint = await this.prisma.complaint.findFirst({
      where: {
        id,
        transferredOrgId: tenant.organizationId,
      },
      select: {
        id: true,
        complaintNo: true,
        status: true,
        transferredOrgId: true,
      },
    });

    if (!complaint) {
      throw new NotFoundException('投诉记录不存在或无权限访问');
    }

    // AC10: 状态校验
    this.workflowService.ensureTransitionAllowed(
      complaint.status,
      PrismaComplaintStatus.TRANSFER_PROCESSING,
      '非法的状态转换：仅已移交的投诉可开始办理',
    );

    const { updatedComplaint } = await this.prisma.$transaction(
      async (tx) => {
        const updated = await tx.complaint.update({
          where: { id },
          data: { status: PrismaComplaintStatus.TRANSFER_PROCESSING },
          select: CREATED_COMPLAINT_SELECT,
        });

        await tx.workflowLog.create({
          data: {
            complaintId: id,
            fromStatus: complaint.status,
            toStatus: PrismaComplaintStatus.TRANSFER_PROCESSING,
            action: 'TRANSFER_START',
            comment: '移交部门开始办理',
            operatorId: tenant.userId,
          },
        });

        return { updatedComplaint: updated };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    await this.auditService.log({
      action: 'COMPLAINT_TRANSFER_START',
      resourceType: 'complaint',
      resourceId: id,
      userId: tenant.userId,
      details: {
        complaintNo: complaint.complaintNo,
        fromStatus: 'TRANSFERRED',
        toStatus: 'TRANSFER_PROCESSING',
      },
    });

    return updatedComplaint;
  }

  /**
   * 提交移交反馈 (移交部门用户)
   * AC5: 状态 TRANSFER_PROCESSING → TRANSFER_FEEDBACK
   * AC6: 数据隔离 - 仅 transferredOrgId 匹配的用户可操作
   */
  async submitTransferFeedback(
    tenant: TenantContext,
    id: string,
    dto: TransferFeedbackDto,
  ) {
    // AC6: 数据隔离 - 验证投诉属于当前移交部门
    const complaint = await this.prisma.complaint.findFirst({
      where: {
        id,
        transferredOrgId: tenant.organizationId,
      },
      select: {
        id: true,
        complaintNo: true,
        status: true,
        transferredOrgId: true,
      },
    });

    if (!complaint) {
      throw new NotFoundException('投诉记录不存在或无权限访问');
    }

    // AC10: 状态校验
    this.workflowService.ensureTransitionAllowed(
      complaint.status,
      PrismaComplaintStatus.TRANSFER_FEEDBACK,
      '非法的状态转换：仅移交办理中的投诉可提交反馈',
    );

    const { updatedComplaint } = await this.prisma.$transaction(
      async (tx) => {
        const updated = await tx.complaint.update({
          where: { id },
          data: {
            status: PrismaComplaintStatus.TRANSFER_FEEDBACK,
            transferFeedbackContent: dto.feedbackContent,
          },
          select: CREATED_COMPLAINT_SELECT,
        });

        // 如果有附件ID，关联到投诉
        if (dto.attachmentIds && dto.attachmentIds.length > 0) {
          await tx.attachment.updateMany({
            where: { id: { in: dto.attachmentIds } },
            data: { complaintId: id },
          });
        }

        await tx.workflowLog.create({
          data: {
            complaintId: id,
            fromStatus: complaint.status,
            toStatus: PrismaComplaintStatus.TRANSFER_FEEDBACK,
            action: 'TRANSFER_FEEDBACK',
            comment: '移交部门提交反馈',
            operatorId: tenant.userId,
          },
        });

        // AC5: 向市局发送站内消息通知
        await tx.notification.create({
          data: {
            type: 'TRANSFER_FEEDBACK_SUBMITTED',
            title: '移交反馈已提交',
            content: `投诉 ${complaint.complaintNo} 移交反馈已提交,请及时审核`,
            targetOrgId: null, // 市局收到
            relatedId: id,
          },
        });

        return { updatedComplaint: updated };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    await this.auditService.log({
      action: 'COMPLAINT_TRANSFER_FEEDBACK',
      resourceType: 'complaint',
      resourceId: id,
      userId: tenant.userId,
      details: {
        complaintNo: complaint.complaintNo,
        fromStatus: 'TRANSFER_PROCESSING',
        toStatus: 'TRANSFER_FEEDBACK',
        feedbackContent: dto.feedbackContent,
        attachmentIds: dto.attachmentIds,
      },
    });

    return updatedComplaint;
  }

  /**
   * 办结移交投诉 (市局用户)
   * AC4: 状态 TRANSFER_FEEDBACK → TRANSFER_COMPLETED (终态)
   * AC5: 向移交部门发送站内消息通知
   * AC6: 状态校验 - 非 TRANSFER_FEEDBACK 状态拒绝办结
   * AC8: 已办结状态不可再操作
   */
  async completeTransfer(
    tenant: TenantContext,
    id: string,
    dto: TransferCompleteDto,
  ) {
    // 查询投诉，市局用户可以查看所有移交投诉
    const complaint = await this.prisma.complaint.findUnique({
      where: { id },
      select: {
        id: true,
        complaintNo: true,
        status: true,
        transferredOrgId: true,
        transferredOrg: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!complaint) {
      throw new NotFoundException('投诉记录不存在');
    }

    // AC8: 已办结状态不可再操作
    if (complaint.status === PrismaComplaintStatus.TRANSFER_COMPLETED) {
      throw new BadRequestException('移交投诉已办结，不可再次操作');
    }

    // AC6: 状态校验 - 非 TRANSFER_FEEDBACK 状态拒绝办结
    this.workflowService.ensureTransitionAllowed(
      complaint.status,
      PrismaComplaintStatus.TRANSFER_COMPLETED,
      '非法的状态转换：仅移交已反馈的投诉可办结',
    );

    const now = new Date();

    const { updatedComplaint } = await this.prisma.$transaction(
      async (tx) => {
        // AC4: 更新状态为 TRANSFER_COMPLETED，记录 completedAt
        const updated = await tx.complaint.update({
          where: { id },
          data: {
            status: PrismaComplaintStatus.TRANSFER_COMPLETED,
            completedAt: now,
          },
          select: CREATED_COMPLAINT_SELECT,
        });

        // 记录 WorkflowLog
        await tx.workflowLog.create({
          data: {
            complaintId: id,
            fromStatus: complaint.status,
            toStatus: PrismaComplaintStatus.TRANSFER_COMPLETED,
            action: 'TRANSFER_COMPLETE',
            comment: dto.comment || '移交投诉已办结',
            operatorId: tenant.userId,
          },
        });

        // AC5: 向移交部门发送站内消息通知
        if (complaint.transferredOrgId) {
          await tx.notification.create({
            data: {
              type: 'TRANSFER_COMPLETED',
              title: '移交投诉已办结',
              content: `投诉 ${complaint.complaintNo} 已办结`,
              targetOrgId: complaint.transferredOrgId,
              relatedId: id,
            },
          });
        }

        return { updatedComplaint: updated };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    // 记录 AuditLog
    await this.auditService.log({
      action: 'COMPLAINT_TRANSFER_COMPLETE',
      resourceType: 'complaint',
      resourceId: id,
      userId: tenant.userId,
      details: {
        complaintNo: complaint.complaintNo,
        fromStatus: 'TRANSFER_FEEDBACK',
        toStatus: 'TRANSFER_COMPLETED',
        comment: dto.comment,
        transferredOrgId: complaint.transferredOrgId,
        transferredOrgName: complaint.transferredOrg?.name,
      },
    });

    return updatedComplaint;
  }
}
