/**
 * ComplaintQueryService - 投诉查询服务
 *
 * 处理投诉列表查询和详情查询
 */
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DataScopeService } from '../../common/services/data-scope.service';
import type { TenantContext, SlaStatusCounts } from '@minyisuqiu/shared';
import { SlaStatus } from '@minyisuqiu/shared';
import {
  Prisma,
  ComplaintStatus as PrismaComplaintStatus,
  ComplaintChannel as PrismaComplaintChannel,
  ComplaintCategory as PrismaComplaintCategory,
} from '@prisma/client';
import { SlaService } from '../workflow/sla.service';
import { QueryComplaintDto } from './dto/query-complaint.dto';
import { buildDownloadUrl, buildPreviewUrl } from './complaint.utils';

@Injectable()
export class ComplaintQueryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly dataScopeService: DataScopeService,
    private readonly slaService: SlaService,
  ) {}

  /**
   * 查询投诉列表 (带数据隔离)
   */
  async findAll(tenant: TenantContext, params: QueryComplaintDto) {
    const page = params.page ?? 1;
    const pageSize = params.pageSize ?? 20;
    const sortBy = params.sortBy ?? 'createdAt';
    const sortOrder = params.sortOrder ?? 'desc';

    const baseWhere = this.buildBaseWhereClause(params);
    const where = this.dataScopeService.buildWhereClause(
      tenant,
      baseWhere,
      'assignedOrgId',
    );

    const orderBy = this.buildOrderByClause(sortBy, sortOrder);

    const [items, total] = await Promise.all([
      this.prisma.complaint.findMany({
        where,
        include: {
          assignedOrg: { select: { id: true, name: true } },
          transferredOrg: { select: { id: true, name: true } },
          createdBy: { select: { id: true, realName: true } },
        },
        orderBy,
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.complaint.count({ where }),
    ]);

    const itemsWithSla = await Promise.all(
      items.map(async (complaint) => {
        const slaInfo = await this.slaService.getSlaStatus(complaint);
        return { ...complaint, slaInfo };
      }),
    );

    // 如果指定了slaStatus筛选，在内存中过滤和排序
    let filteredItems = itemsWithSla;
    if (params.slaStatus) {
      filteredItems = this.filterBySlaStatus(itemsWithSla, params.slaStatus);
    }

    return {
      items: filteredItems,
      total: params.slaStatus ? filteredItems.length : total,
      page,
      pageSize,
      totalPages: params.slaStatus
        ? Math.ceil(filteredItems.length / pageSize)
        : Math.ceil(total / pageSize),
    };
  }

  /**
   * AC2, AC6, AC7: 查询移交投诉列表
   * 仅返回 transferredOrgId = 当前用户部门的投诉
   */
  async findTransferComplaints(tenant: TenantContext, params: QueryComplaintDto) {
    const page = params.page ?? 1;
    const pageSize = params.pageSize ?? 20;
    const sortBy = params.sortBy ?? 'createdAt';
    const sortOrder = params.sortOrder ?? 'desc';

    // AC6: 强制过滤 transferredOrgId = 当前用户部门
    const baseWhere: Prisma.ComplaintWhereInput = {
      transferredOrgId: tenant.organizationId,
    };

    // 移交状态筛选
    if (params.status) {
      baseWhere.status = params.status as PrismaComplaintStatus;
    } else {
      // 默认显示所有移交相关状态
      baseWhere.status = {
        in: [
          PrismaComplaintStatus.TRANSFERRED,
          PrismaComplaintStatus.TRANSFER_PROCESSING,
          PrismaComplaintStatus.TRANSFER_FEEDBACK,
          PrismaComplaintStatus.TRANSFER_COMPLETED,
        ],
      };
    }

    // 关键字搜索
    if (params.keyword) {
      baseWhere.OR = [
        { complaintNo: { contains: params.keyword, mode: 'insensitive' } },
        { content: { contains: params.keyword, mode: 'insensitive' } },
      ];
    }

    const orderBy = this.buildOrderByClause(sortBy, sortOrder);

    const [items, total] = await Promise.all([
      this.prisma.complaint.findMany({
        where: baseWhere,
        include: {
          assignedOrg: { select: { id: true, name: true } },
          transferredOrg: { select: { id: true, name: true } },
          createdBy: { select: { id: true, realName: true } },
        },
        orderBy,
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.complaint.count({ where: baseWhere }),
    ]);

    return {
      items,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  /**
   * 获取移交待办数量 (AC1: 工作台移交待办卡片)
   */
  async getTransferPendingCount(tenant: TenantContext): Promise<number> {
    return this.prisma.complaint.count({
      where: {
        transferredOrgId: tenant.organizationId,
        status: {
          in: [
            PrismaComplaintStatus.TRANSFERRED,
            PrismaComplaintStatus.TRANSFER_PROCESSING,
          ],
        },
      },
    });
  }

  /**
   * 获取SLA状态数量统计 (带数据隔离)
   */
  async getSlaStatusCounts(tenant: TenantContext): Promise<SlaStatusCounts> {
    // 只统计进行中的投诉 (非终态)
    const activeStatuses = [
      PrismaComplaintStatus.REGISTERED,
      PrismaComplaintStatus.ACCEPTED,
      PrismaComplaintStatus.DISPATCHED,
      PrismaComplaintStatus.PROCESSING,
      PrismaComplaintStatus.FEEDBACK_SUBMITTED,
    ];

    const baseWhere: Prisma.ComplaintWhereInput = {
      status: { in: activeStatuses },
    };

    const where = this.dataScopeService.buildWhereClause(
      tenant,
      baseWhere,
      'assignedOrgId',
    );

    const complaints = await this.prisma.complaint.findMany({ where });

    const counts: SlaStatusCounts = {
      warning: 0,
      overdue: 0,
      normal: 0,
      completed: 0,
    };

    for (const complaint of complaints) {
      const slaInfo = await this.slaService.getSlaStatus(complaint);
      if (!slaInfo) continue;

      switch (slaInfo.status) {
        case SlaStatus.WARNING:
          counts.warning++;
          break;
        case SlaStatus.OVERDUE:
          counts.overdue++;
          break;
        case SlaStatus.NORMAL:
          counts.normal++;
          break;
        case SlaStatus.COMPLETED:
        case SlaStatus.OVERDUE_COMPLETED:
          counts.completed++;
          break;
      }
    }

    return counts;
  }

  /**
   * 按SLA状态筛选并排序
   */
  private filterBySlaStatus<T extends { slaInfo?: { status: SlaStatus; remainingDays: number } | null }>(
    items: T[],
    slaStatus: SlaStatus,
  ): T[] {
    const filtered = items.filter((item) => item.slaInfo?.status === slaStatus);

    // 按剩余天数升序排序 (最紧急的在前)
    return filtered.sort((a, b) => {
      const daysA = a.slaInfo?.remainingDays ?? 999;
      const daysB = b.slaInfo?.remainingDays ?? 999;
      return daysA - daysB;
    });
  }

  /**
   * 查询单个投诉详情 (带越权访问防护)
   */
  async findOne(tenant: TenantContext, id: string) {
    const where = this.dataScopeService.buildWhereClause<Prisma.ComplaintWhereInput>(
      tenant,
      { id },
      'assignedOrgId',
    );

    const complaint = await this.prisma.complaint.findFirst({
      where,
      include: {
        assignedOrg: { select: { id: true, name: true } },
        transferredOrg: { select: { id: true, name: true } },
        createdBy: {
          select: {
            id: true,
            realName: true,
            organization: { select: { name: true } },
          },
        },
        workflowLogs: {
          include: {
            operator: {
              select: {
                id: true,
                realName: true,
                organization: { select: { name: true } },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
        attachments: {
          select: {
            id: true,
            fileName: true,
            fileType: true,
            fileSize: true,
            filePath: true,
            uploaderId: true,
            createdAt: true,
          },
        },
      },
    });

    if (!complaint) {
      return null;
    }

    const slaInfo = await this.slaService.getSlaStatus(complaint);

    return this.formatComplaintDetail(complaint, slaInfo);
  }

  private buildBaseWhereClause(
    params: QueryComplaintDto,
  ): Prisma.ComplaintWhereInput {
    const baseWhere: Prisma.ComplaintWhereInput = {};

    if (params.status) {
      baseWhere.status = params.status as PrismaComplaintStatus;
    }

    if (params.channel) {
      baseWhere.channel = params.channel as PrismaComplaintChannel;
    }

    if (params.category) {
      baseWhere.category = params.category as PrismaComplaintCategory;
    }

    if (params.keyword) {
      baseWhere.OR = [
        { complaintNo: { contains: params.keyword, mode: 'insensitive' } },
        { complainantName: { contains: params.keyword, mode: 'insensitive' } },
        { content: { contains: params.keyword, mode: 'insensitive' } },
      ];
    }

    if (params.startDate || params.endDate) {
      baseWhere.createdAt = {};
      if (params.startDate) {
        baseWhere.createdAt.gte = new Date(params.startDate);
      }
      if (params.endDate) {
        const endDate = new Date(params.endDate);
        endDate.setHours(23, 59, 59, 999);
        baseWhere.createdAt.lte = endDate;
      }
    }

    if (params.organizationId) {
      baseWhere.assignedOrgId = params.organizationId;
    }

    return baseWhere;
  }

  private buildOrderByClause(
    sortBy: string,
    sortOrder: string,
  ): Prisma.ComplaintOrderByWithRelationInput {
    if (sortBy === 'complaintNo' || sortBy === 'createdAt') {
      return { [sortBy]: sortOrder };
    }
    return { createdAt: 'desc' };
  }

  private formatComplaintDetail(complaint: any, slaInfo: any) {
    return {
      ...complaint,
      slaInfo,
      createdBy: complaint.createdBy
        ? {
            id: complaint.createdBy.id,
            realName: complaint.createdBy.realName,
            organizationName: complaint.createdBy.organization?.name,
          }
        : undefined,
      workflowLogs: complaint.workflowLogs?.map((log: any) => ({
        ...log,
        operator: log.operator
          ? {
              id: log.operator.id,
              realName: log.operator.realName,
              organizationName: log.operator.organization?.name,
            }
          : undefined,
      })),
      attachments: complaint.attachments?.map((attachment: any) => ({
        ...attachment,
        uploadedAt: attachment.createdAt,
        downloadUrl: buildDownloadUrl(attachment),
        previewUrl: buildPreviewUrl(attachment),
      })),
    };
  }
}
