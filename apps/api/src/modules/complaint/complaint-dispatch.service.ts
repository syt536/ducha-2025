/**
 * ComplaintDispatchService - 投诉派发服务
 *
 * 处理投诉派发相关操作：单件派发、批量派发
 */
import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { BatchDispatchResult, TenantContext } from '@minyisuqiu/shared';
import {
  Prisma,
  ComplaintStatus as PrismaComplaintStatus,
  OrganizationType as PrismaOrganizationType,
} from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { WorkflowService } from '../workflow/workflow.service';
import { SlaService } from '../workflow/sla.service';
import { NotificationService } from '../notification/notification.service';
import { BatchDispatchDto } from './dto/batch-dispatch.dto';
import { DispatchAuditEntry, NotificationJob } from './complaint.utils';

@Injectable()
export class ComplaintDispatchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly workflowService: WorkflowService,
    private readonly slaService: SlaService,
    private readonly notificationService: NotificationService,
  ) {}

  /**
   * 批量派发投诉
   */
  async batchDispatch(
    tenant: TenantContext | undefined,
    dto: BatchDispatchDto,
    userId: string,
  ): Promise<BatchDispatchResult> {
    if (!tenant) {
      throw new UnauthorizedException('缺少租户上下文，无法派发投诉');
    }

    if (!dto.complaintIds || dto.complaintIds.length === 0) {
      throw new BadRequestException('请选择至少一条投诉进行派发');
    }

    const organization = await this.prisma.organization.findUnique({
      where: { id: dto.organizationId },
      select: { id: true, name: true, type: true },
    });

    if (!organization) {
      throw new BadRequestException('责任单位不存在');
    }

    if (organization.type === PrismaOrganizationType.TRANSFER) {
      throw new BadRequestException('所选单位不是有效的责任单位');
    }

    const notificationsQueue: NotificationJob[] = [];
    const auditQueue: DispatchAuditEntry[] = [];
    const result: BatchDispatchResult = {
      successCount: 0,
      failedCount: 0,
      errors: [],
    };

    await this.prisma.$transaction(async (tx) => {
      for (const complaintId of dto.complaintIds) {
        try {
          await this.processDispatchItem(
            tx,
            complaintId,
            dto,
            userId,
            result,
            notificationsQueue,
            auditQueue,
          );
        } catch (error) {
          if (error instanceof BadRequestException) {
            throw error;
          }
          result.failedCount += 1;
          result.errors.push({
            complaintId,
            reason:
              error instanceof Error ? error.message : '派发失败，请稍后重试',
          });
        }
      }
    });

    await this.sendDispatchNotifications(notificationsQueue);
    await this.logDispatchAudits(auditQueue, dto, userId);

    return result;
  }

  private async processDispatchItem(
    tx: Prisma.TransactionClient,
    complaintId: string,
    dto: BatchDispatchDto,
    userId: string,
    result: BatchDispatchResult,
    notificationsQueue: NotificationJob[],
    auditQueue: DispatchAuditEntry[],
  ) {
    const complaint = await tx.complaint.findUnique({
      where: { id: complaintId },
      select: { id: true, complaintNo: true, status: true },
    });

    if (!complaint) {
      result.failedCount += 1;
      result.errors.push({ complaintId, reason: '投诉不存在' });
      return;
    }

    if (complaint.status !== PrismaComplaintStatus.ACCEPTED) {
      throw new BadRequestException(
        `投诉${complaint.complaintNo}状态不允许派发`,
      );
    }

    this.workflowService.ensureTransitionAllowed(
      complaint.status,
      PrismaComplaintStatus.DISPATCHED,
      '投诉状态不允许派发',
    );

    const dispatchResult = await this.dispatchSingleComplaint(
      tx,
      complaint.id,
      dto.organizationId,
      userId,
      dto.notes,
    );

    notificationsQueue.push({
      complaintId: complaint.id,
      organizationId: dto.organizationId,
      deadline: dispatchResult.deadline,
    });
    auditQueue.push({
      complaintId: complaint.id,
      complaintNo: complaint.complaintNo,
      deadline: dispatchResult.deadline,
    });

    result.successCount += 1;
  }

  private async dispatchSingleComplaint(
    tx: Prisma.TransactionClient,
    complaintId: string,
    organizationId: string,
    userId: string,
    notes?: string,
  ): Promise<{ dispatchedAt: Date; deadline: Date }> {
    const dispatchedAt = new Date();
    const deadline = await this.slaService.calculateDeadline(dispatchedAt);

    await tx.complaint.update({
      where: { id: complaintId },
      data: {
        status: PrismaComplaintStatus.DISPATCHED,
        assignedOrgId: organizationId,
        dispatchedAt,
        deadline,
      },
    });

    await tx.workflowLog.create({
      data: {
        complaintId,
        fromStatus: PrismaComplaintStatus.ACCEPTED,
        toStatus: PrismaComplaintStatus.DISPATCHED,
        action: 'DISPATCH',
        comment: notes ?? `派发至${organizationId}`,
        operatorId: userId,
      },
    });

    return { dispatchedAt, deadline };
  }

  private async sendDispatchNotifications(queue: NotificationJob[]) {
    await Promise.all(
      queue.map((job) =>
        this.notificationService.notifyComplaintDispatched(
          job.complaintId,
          job.organizationId,
          job.deadline,
        ),
      ),
    );
  }

  private async logDispatchAudits(
    queue: DispatchAuditEntry[],
    dto: BatchDispatchDto,
    userId: string,
  ) {
    await Promise.all(
      queue.map((entry) =>
        this.auditService.log({
          action: 'COMPLAINT_DISPATCH',
          resourceType: 'complaint',
          resourceId: entry.complaintId,
          userId,
          details: {
            complaintNo: entry.complaintNo,
            organizationId: dto.organizationId,
            deadline: entry.deadline.toISOString(),
            notes: dto.notes ?? null,
          },
        }),
      ),
    );
  }
}
