/**
 * ComplaintService - 投诉服务主入口
 *
 * 职责：投诉创建和编号生成
 * 查询功能委托给 ComplaintQueryService
 * 工作流功能委托给 ComplaintWorkflowService
 * 派发功能委托给 ComplaintDispatchService
 */
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { BatchDispatchResult, TenantContext } from '@minyisuqiu/shared';
import {
  Prisma,
  ComplaintStatus as PrismaComplaintStatus,
  ComplaintChannel as PrismaComplaintChannel,
  ComplaintCategory as PrismaComplaintCategory,
} from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { CreateComplaintDto } from './dto/create-complaint.dto';
import { QueryComplaintDto } from './dto/query-complaint.dto';
import { TransferComplaintDto } from './dto/transfer-complaint.dto';
import { BatchDispatchDto } from './dto/batch-dispatch.dto';
import { SubmitFeedbackDto } from './dto/submit-feedback.dto';
import { ReviewComplaintDto } from './dto/review-complaint.dto';
import { CompleteComplaintDto } from './dto/complete-complaint.dto';
import { TransferFeedbackDto } from './dto/transfer-feedback.dto';
import { TransferCompleteDto } from './dto/transfer-complete.dto';
import { CREATED_COMPLAINT_SELECT } from './complaint.utils';
import { ComplaintQueryService } from './complaint-query.service';
import { ComplaintWorkflowService } from './complaint-workflow.service';
import { ComplaintDispatchService } from './complaint-dispatch.service';

@Injectable()
export class ComplaintService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly queryService: ComplaintQueryService,
    private readonly workflowService: ComplaintWorkflowService,
    private readonly dispatchService: ComplaintDispatchService,
  ) {}

  /**
   * 创建投诉
   */
  async create(tenant: TenantContext | undefined, dto: CreateComplaintDto) {
    if (!tenant) {
      throw new UnauthorizedException('缺少租户上下文，无法登记投诉');
    }

    const { complaint } = await this.prisma.$transaction(
      async (tx) => {
        const complaintNo = await this.generateComplaintNo(tx);

        const createdComplaint = await tx.complaint.create({
          data: {
            complaintNo,
            complainantName: dto.complainantName,
            complainantPhone: dto.complainantPhone ?? null,
            complainantIdCard: dto.complainantIdCard ?? null,
            channel: dto.channel as PrismaComplaintChannel,
            category: dto.category as PrismaComplaintCategory,
            location: dto.location ?? null,
            content: dto.content,
            status: PrismaComplaintStatus.REGISTERED,
            assignedOrgId: tenant.organizationId,
            createdById: tenant.userId,
          },
          select: CREATED_COMPLAINT_SELECT,
        });

        await tx.workflowLog.create({
          data: {
            complaintId: createdComplaint.id,
            fromStatus: PrismaComplaintStatus.REGISTERED,
            toStatus: PrismaComplaintStatus.REGISTERED,
            action: 'create',
            comment: '投诉登记',
            operatorId: tenant.userId,
          },
        });

        return { complaint: createdComplaint };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    await this.auditService.log({
      action: 'COMPLAINT_CREATE',
      resourceType: 'complaint',
      resourceId: complaint.id,
      userId: tenant.userId,
      details: {
        complaintNo: complaint.complaintNo,
        channel: complaint.channel,
        category: complaint.category,
        organizationId: tenant.organizationId,
      },
    });

    return complaint;
  }

  // 委托方法 - 查询
  async findAll(tenant: TenantContext, params: QueryComplaintDto) {
    return this.queryService.findAll(tenant, params);
  }

  async findOne(tenant: TenantContext, id: string) {
    return this.queryService.findOne(tenant, id);
  }

  async getSlaStatusCounts(tenant: TenantContext) {
    return this.queryService.getSlaStatusCounts(tenant);
  }

  async findTransferComplaints(tenant: TenantContext, params: QueryComplaintDto) {
    return this.queryService.findTransferComplaints(tenant, params);
  }

  async getTransferPendingCount(tenant: TenantContext) {
    return this.queryService.getTransferPendingCount(tenant);
  }

  // 委托方法 - 工作流
  async startProcessing(tenant: TenantContext, id: string) {
    return this.workflowService.startProcessing(tenant, id);
  }

  async acceptComplaint(tenant: TenantContext, id: string) {
    return this.workflowService.acceptComplaint(tenant, id);
  }

  async transferComplaint(
    tenant: TenantContext,
    id: string,
    dto: TransferComplaintDto,
  ) {
    return this.workflowService.transferComplaint(tenant, id, dto);
  }

  async submitFeedback(
    tenant: TenantContext,
    id: string,
    dto: SubmitFeedbackDto,
    files: Express.Multer.File[],
  ) {
    return this.workflowService.submitFeedback(tenant, id, dto, files);
  }

  async reviewComplaint(
    tenant: TenantContext,
    id: string,
    dto: ReviewComplaintDto,
  ) {
    return this.workflowService.reviewComplaint(tenant, id, dto);
  }

  async completeComplaint(
    tenant: TenantContext,
    id: string,
    dto: CompleteComplaintDto,
  ) {
    return this.workflowService.completeComplaint(tenant, id, dto);
  }

  // 委托方法 - 移交流程
  async startTransferProcessing(tenant: TenantContext, id: string) {
    return this.workflowService.startTransferProcessing(tenant, id);
  }

  async submitTransferFeedback(
    tenant: TenantContext,
    id: string,
    dto: TransferFeedbackDto,
  ) {
    return this.workflowService.submitTransferFeedback(tenant, id, dto);
  }

  async completeTransfer(
    tenant: TenantContext,
    id: string,
    dto: TransferCompleteDto,
  ) {
    return this.workflowService.completeTransfer(tenant, id, dto);
  }

  // 委托方法 - 派发
  async batchDispatch(
    tenant: TenantContext | undefined,
    dto: BatchDispatchDto,
    userId: string,
  ): Promise<BatchDispatchResult> {
    return this.dispatchService.batchDispatch(tenant, dto, userId);
  }

  private async generateComplaintNo(
    tx: Prisma.TransactionClient,
    now: Date = new Date(),
  ): Promise<string> {
    const year = now.getFullYear();
    const month = `${now.getMonth() + 1}`.padStart(2, '0');
    const day = `${now.getDate()}`.padStart(2, '0');
    const dateSegment = `${year}${month}${day}`;
    const prefix = `TS${dateSegment}`;

    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);
    const startOfNextDay = new Date(startOfDay);
    startOfNextDay.setDate(startOfDay.getDate() + 1);

    const todaysCount = await tx.complaint.count({
      where: {
        createdAt: { gte: startOfDay, lt: startOfNextDay },
      },
    });

    const sequence = todaysCount + 1;
    const suffix = `${sequence}`.padStart(4, '0');
    return `${prefix}${suffix}`;
  }
}
