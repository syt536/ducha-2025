/**
 * ExtensionService - 延期申请服务
 *
 * 职责：处理延期申请、审批同意、审批拒绝
 * AC3, AC6, AC7, AC8, AC9, AC10, AC12
 */
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  ComplaintStatus,
  ExtensionRequestStatus,
  NotificationType,
  UserRole,
  UserStatus,
} from '@prisma/client';
import type { TenantContext } from '@minyisuqiu/shared';
import { OrganizationType } from '@minyisuqiu/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { WorkflowService } from '../workflow/workflow.service';
import { CreateExtensionDto, RejectExtensionDto } from './dto/extension.dto';
import { CREATED_COMPLAINT_SELECT } from './complaint.utils';

@Injectable()
export class ExtensionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly workflowService: WorkflowService,
  ) {}

  /**
   * 创建延期申请 (AC3, AC8, AC12)
   * 分县局用户为本单位办理中的投诉申请延期
   */
  async createExtension(
    tenant: TenantContext,
    complaintId: string,
    dto: CreateExtensionDto,
  ) {
    // AC12: 数据隔离校验 - 分县局只能为本单位投诉申请延期
    const complaint = await this.prisma.complaint.findFirst({
      where: {
        id: complaintId,
        assignedOrgId: tenant.organizationId,
      },
      select: {
        id: true,
        complaintNo: true,
        status: true,
        deadline: true,
        assignedOrgId: true,
      },
    });

    if (!complaint) {
      throw new NotFoundException('投诉不存在或无权限访问');
    }

    // AC3: 状态转换验证 - 仅办理中可申请延期
    this.workflowService.ensureTransitionAllowed(
      complaint.status,
      ComplaintStatus.EXTENSION_PENDING,
      '非法的状态转换：仅办理中的投诉可申请延期',
    );

    // AC4: 预计完成时间必须晚于当前deadline
    const expectedDeadline = new Date(dto.expectedDeadline);
    if (complaint.deadline && expectedDeadline <= complaint.deadline) {
      throw new BadRequestException('预计完成时间必须晚于当前截止日期');
    }

    const { updatedComplaint } = await this.prisma.$transaction(
      async (tx) => {
        // 更新投诉状态为延期审批中
        const updated = await tx.complaint.update({
          where: { id: complaintId },
          data: { status: ComplaintStatus.EXTENSION_PENDING },
          select: CREATED_COMPLAINT_SELECT,
        });

        // 创建延期申请记录
        await tx.extensionRequest.create({
          data: {
            complaintId,
            reason: dto.reason,
            expectedDeadline,
            status: ExtensionRequestStatus.PENDING,
            requesterId: tenant.userId,
          },
        });

        // 记录WorkflowLog
        await tx.workflowLog.create({
          data: {
            complaintId,
            fromStatus: complaint.status,
            toStatus: ComplaintStatus.EXTENSION_PENDING,
            action: 'REQUEST_EXTENSION',
            comment: `申请延期: ${dto.reason.substring(0, 50)}...`,
            operatorId: tenant.userId,
          },
        });

        // AC3: 向市局管理员发送通知
        const cityUsers = await tx.user.findMany({
          where: {
            role: { in: [UserRole.CITY_ADMIN, UserRole.CITY_OPERATOR] },
            status: UserStatus.ACTIVE,
          },
          select: { id: true },
        });

        if (cityUsers.length > 0) {
          await tx.notification.createMany({
            data: cityUsers.map((user) => ({
              type: NotificationType.EXTENSION_REQUEST,
              title: '延期申请待审批',
              content: `投诉 ${complaint.complaintNo} 申请延期，请及时审批`,
              targetUserId: user.id,
              relatedId: complaintId,
            })),
          });
        }

        return { updatedComplaint: updated };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    await this.auditService.log({
      action: 'EXTENSION_REQUEST',
      resourceType: 'complaint',
      resourceId: complaintId,
      userId: tenant.userId,
      details: {
        complaintNo: complaint.complaintNo,
        reason: dto.reason,
        expectedDeadline: dto.expectedDeadline,
      },
    });

    return updatedComplaint;
  }

  /**
   * 同意延期申请 (AC6, AC9)
   * 市局用户审批同意延期
   */
  async approveExtension(tenant: TenantContext, complaintId: string) {
    const complaint = await this.prisma.complaint.findUnique({
      where: { id: complaintId },
      select: {
        id: true,
        complaintNo: true,
        status: true,
        deadline: true,
        assignedOrgId: true,
      },
    });

    if (!complaint) {
      throw new NotFoundException('投诉不存在');
    }

    // 验证状态
    this.workflowService.ensureTransitionAllowed(
      complaint.status,
      ComplaintStatus.PROCESSING,
      '非法的状态转换：仅延期审批中的投诉可进行审批',
    );

    // 查找待审批的延期申请
    const extensionRequest = await this.prisma.extensionRequest.findFirst({
      where: {
        complaintId,
        status: ExtensionRequestStatus.PENDING,
      },
      select: {
        id: true,
        expectedDeadline: true,
        requesterId: true,
      },
    });

    if (!extensionRequest) {
      throw new BadRequestException('未找到待审批的延期申请');
    }

    const { updatedComplaint } = await this.prisma.$transaction(
      async (tx) => {
        // AC6: 更新投诉deadline为预计完成时间，状态恢复为办理中
        const updated = await tx.complaint.update({
          where: { id: complaintId },
          data: {
            status: ComplaintStatus.PROCESSING,
            deadline: extensionRequest.expectedDeadline,
          },
          select: CREATED_COMPLAINT_SELECT,
        });

        // 更新延期申请状态
        await tx.extensionRequest.update({
          where: { id: extensionRequest.id },
          data: {
            status: ExtensionRequestStatus.APPROVED,
            approverId: tenant.userId,
          },
        });

        // 记录WorkflowLog
        await tx.workflowLog.create({
          data: {
            complaintId,
            fromStatus: ComplaintStatus.EXTENSION_PENDING,
            toStatus: ComplaintStatus.PROCESSING,
            action: 'APPROVE_EXTENSION',
            comment: '延期申请已同意',
            operatorId: tenant.userId,
          },
        });

        // AC6: 向分县局申请人发送通知
        await tx.notification.create({
          data: {
            type: NotificationType.EXTENSION_RESULT,
            title: '延期申请已同意',
            content: `投诉 ${complaint.complaintNo} 的延期申请已被同意，新截止日期：${extensionRequest.expectedDeadline.toLocaleDateString('zh-CN')}`,
            targetUserId: extensionRequest.requesterId,
            relatedId: complaintId,
          },
        });

        return { updatedComplaint: updated };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    await this.auditService.log({
      action: 'EXTENSION_APPROVED',
      resourceType: 'complaint',
      resourceId: complaintId,
      userId: tenant.userId,
      details: {
        complaintNo: complaint.complaintNo,
        newDeadline: extensionRequest.expectedDeadline,
      },
    });

    return updatedComplaint;
  }

  /**
   * 拒绝延期申请 (AC7, AC10)
   * 市局用户审批拒绝延期
   */
  async rejectExtension(
    tenant: TenantContext,
    complaintId: string,
    dto: RejectExtensionDto,
  ) {
    const complaint = await this.prisma.complaint.findUnique({
      where: { id: complaintId },
      select: {
        id: true,
        complaintNo: true,
        status: true,
        deadline: true,
        assignedOrgId: true,
      },
    });

    if (!complaint) {
      throw new NotFoundException('投诉不存在');
    }

    // 验证状态
    this.workflowService.ensureTransitionAllowed(
      complaint.status,
      ComplaintStatus.PROCESSING,
      '非法的状态转换：仅延期审批中的投诉可进行审批',
    );

    // 查找待审批的延期申请
    const extensionRequest = await this.prisma.extensionRequest.findFirst({
      where: {
        complaintId,
        status: ExtensionRequestStatus.PENDING,
      },
      select: {
        id: true,
        requesterId: true,
      },
    });

    if (!extensionRequest) {
      throw new BadRequestException('未找到待审批的延期申请');
    }

    const { updatedComplaint } = await this.prisma.$transaction(
      async (tx) => {
        // AC7: 投诉状态恢复为办理中，deadline不变
        const updated = await tx.complaint.update({
          where: { id: complaintId },
          data: { status: ComplaintStatus.PROCESSING },
          select: CREATED_COMPLAINT_SELECT,
        });

        // 更新延期申请状态为已拒绝，记录拒绝原因
        await tx.extensionRequest.update({
          where: { id: extensionRequest.id },
          data: {
            status: ExtensionRequestStatus.REJECTED,
            rejectionReason: dto.reason,
            approverId: tenant.userId,
          },
        });

        // 记录WorkflowLog（包含拒绝原因）
        await tx.workflowLog.create({
          data: {
            complaintId,
            fromStatus: ComplaintStatus.EXTENSION_PENDING,
            toStatus: ComplaintStatus.PROCESSING,
            action: 'REJECT_EXTENSION',
            comment: `延期申请已拒绝: ${dto.reason}`,
            operatorId: tenant.userId,
          },
        });

        // AC7: 向分县局申请人发送通知
        await tx.notification.create({
          data: {
            type: NotificationType.EXTENSION_RESULT,
            title: '延期申请已拒绝',
            content: `投诉 ${complaint.complaintNo} 的延期申请已被拒绝，原因：${dto.reason}`,
            targetUserId: extensionRequest.requesterId,
            relatedId: complaintId,
          },
        });

        return { updatedComplaint: updated };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    await this.auditService.log({
      action: 'EXTENSION_REJECTED',
      resourceType: 'complaint',
      resourceId: complaintId,
      userId: tenant.userId,
      details: {
        complaintNo: complaint.complaintNo,
        rejectionReason: dto.reason,
      },
    });

    return updatedComplaint;
  }

  /**
   * 查询投诉的待审批延期申请 (AC5)
   */
  async findPendingByComplaintId(
    tenant: TenantContext,
    complaintId: string,
  ) {
    const complaint = await this.prisma.complaint.findUnique({
      where: { id: complaintId },
      select: { assignedOrgId: true },
    });

    if (!complaint) {
      throw new NotFoundException('投诉不存在或无权限访问');
    }

    const isCityUser = tenant.organizationType === OrganizationType.CITY;

    if (!isCityUser && complaint.assignedOrgId !== tenant.organizationId) {
      throw new NotFoundException('投诉不存在或无权限访问');
    }

    return this.prisma.extensionRequest.findFirst({
      where: {
        complaintId,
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
  }
}
