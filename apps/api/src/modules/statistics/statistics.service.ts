import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ComplaintCategory as PrismaComplaintCategory, ComplaintStatus } from '@prisma/client';
import {
  StatisticsOverviewDto,
  StatisticsQueryDto,
  CategoryMatrixQueryDto,
  CategoryMatrixResponseDto,
  ComprehensiveStatisticsQueryDto,
  ComprehensiveStatisticsResponseDto,
  StatusDistributionQueryDto,
  StatusDistributionResponseDto,
  StatusDistributionDto,
} from './dto';
import { CacheService } from './cache.service';
import type { TenantContext } from '@minyisuqiu/shared';
import { OrganizationType } from '@minyisuqiu/shared';

@Injectable()
export class StatisticsService {
  constructor(
    private prisma: PrismaService,
    private cacheService: CacheService,
  ) {}

  async calculateOverview(query: StatisticsQueryDto, organizationId?: string): Promise<StatisticsOverviewDto> {
    // 验证日期格式和范围
    const startDate = new Date(query.startDate);
    const endDate = new Date(query.endDate);

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      throw new BadRequestException('Invalid date format: dates must be ISO 8601 format');
    }

    if (endDate < startDate) {
      throw new BadRequestException('End date cannot be earlier than start date');
    }

    // 应用租户隔离：分县局限制为本单位数据
    const finalOrgId = organizationId || query.organizationId;

    // 构建基础查询条件
    const baseWhere = {
      createdAt: { gte: startDate, lte: endDate },
      ...(finalOrgId && { assignedOrgId: finalOrgId }),
      ...(query.category && { category: query.category as PrismaComplaintCategory }),
    };

    // 1. 计算投诉总量
    const totalComplaints = await this.prisma.complaint.count({ where: baseWhere });

    // 2. 计算超期件数和超期率
    const overdueCount = await this.prisma.complaint.count({
      where: { ...baseWhere, isOverdue: true },
    });
    const overdueRate = totalComplaints > 0 ? (overdueCount / totalComplaints) * 100 : 0;

    // 3. 计算退回件数和退回率
    const returnCount = await this.prisma.workflowLog.count({
      where: { action: 'RETURNED', complaint: { ...baseWhere } },
    });
    const returnRate = totalComplaints > 0 ? (returnCount / totalComplaints) * 100 : 0;

    // 4. 计算满意度相关指标
    const satisfiedCount = await this.prisma.complaint.count({
      where: { ...baseWhere, satisfaction: 'SATISFIED' },
    });
    const unsatisfiedCount = await this.prisma.complaint.count({
      where: { ...baseWhere, satisfaction: 'UNSATISFIED' },
    });
    const totalSatisfactionComplaints = satisfiedCount + unsatisfiedCount;
    const satisfactionRate = totalSatisfactionComplaints > 0 ? (satisfiedCount / totalSatisfactionComplaints) * 100 : 0;

    // 5. 计算重复投诉次数
    const repeatComplaintCount = await this.calculateRepeatComplaints(baseWhere);

    // 6. 计算环比和同比
    const momChange = await this.calculateMomChange(query, finalOrgId);
    const yoyChange = await this.calculateYoyChange(query, finalOrgId);

    // 7. 计算比重（当前期对全局的占比）
    const proportion = await this.calculateProportion(baseWhere);

    // 8. 计算百警投诉数
    const complaintsPerHundredOfficers = await this.calculateComplaintsPerHundredOfficers(totalComplaints, finalOrgId);

    return {
      totalComplaints,
      overdueCount,
      overdueRate: Math.round(overdueRate * 100) / 100,
      returnCount,
      returnRate: Math.round(returnRate * 100) / 100,
      satisfiedCount,
      unsatisfiedCount,
      satisfactionRate: Math.round(satisfactionRate * 100) / 100,
      repeatComplaintCount,
      momChange: Math.round(momChange * 100) / 100,
      yoyChange: Math.round(yoyChange * 100) / 100,
      proportion: Math.round(proportion * 100) / 100,
      complaintsPerHundredOfficers: Math.round(complaintsPerHundredOfficers * 100) / 100,
    };
  }

  /**
   * 获取综合统计数据 (AC7 格式)
   * 返回 current + comparison + period 三部分结构
   */
  async getComprehensiveStatistics(
    query: ComprehensiveStatisticsQueryDto,
    tenantOrgId?: string,
  ): Promise<ComprehensiveStatisticsResponseDto> {
    // 验证日期格式和范围
    const startDate = new Date(query.startDate);
    const endDate = new Date(query.endDate);

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      throw new BadRequestException({
        code: 'INVALID_DATE_FORMAT',
        message: '日期格式必须为 ISO 8601 (YYYY-MM-DD)',
      });
    }

    if (endDate < startDate) {
      throw new BadRequestException({
        code: 'INVALID_DATE_RANGE',
        message: '结束日期不能早于开始日期',
      });
    }

    // 验证单位是否存在（如果指定了 organizationId）
    const finalOrgId = tenantOrgId || query.organizationId;
    if (query.organizationId) {
      const org = await this.prisma.organization.findUnique({ where: { id: query.organizationId } });
      if (!org) {
        throw new NotFoundException({
          code: 'ORGANIZATION_NOT_FOUND',
          message: '指定的单位不存在',
        });
      }
    }

    // 生成缓存 key
    const cacheKey = `comprehensive-${query.startDate}-${query.endDate}-${finalOrgId || 'global'}-${query.category || 'all'}`;
    const cached = this.cacheService.getCachedStatistics(cacheKey);
    if (cached) return cached;

    // 复用现有计算逻辑
    const overviewQuery: StatisticsQueryDto = {
      startDate: query.startDate,
      endDate: query.endDate,
      organizationId: query.organizationId,
      category: query.category,
    };
    const overview = await this.calculateOverview(overviewQuery, tenantOrgId);

    // 获取百警投诉数（处理 N/A 情况）
    const policePerHundred = await this.getPoliceCountWithNullHandling(
      overview.totalComplaints,
      finalOrgId,
    );

    // 获取环比同比（处理历史数据不足情况）
    const momResult = await this.getMomChangeWithNullHandling(overviewQuery, finalOrgId);
    const yoyResult = await this.getYoyChangeWithNullHandling(overviewQuery, finalOrgId);

    // 构建响应
    const response: ComprehensiveStatisticsResponseDto = {
      current: {
        totalComplaints: overview.totalComplaints,
        overdueCount: overview.overdueCount,
        overdueRate: overview.overdueRate,
        returnCount: overview.returnCount,
        returnRate: overview.returnRate,
        satisfiedCount: overview.satisfiedCount,
        unsatisfiedCount: overview.unsatisfiedCount,
        satisfactionRate: overview.satisfactionRate,
        repeatComplaintCount: overview.repeatComplaintCount,
        proportion: overview.proportion,
        complaintsPerHundredOfficers: policePerHundred,
      },
      comparison: {
        mom: momResult,
        yoy: yoyResult,
      },
      period: {
        startDate: query.startDate,
        endDate: query.endDate,
      },
    };

    // 缓存结果
    this.cacheService.setCachedStatistics(cacheKey, response);
    return response;
  }

  async getStatusDistribution(
    query: StatusDistributionQueryDto,
    tenantContext?: TenantContext,
  ): Promise<StatusDistributionResponseDto> {
    const startDate = new Date(query.startDate);
    const endDate = new Date(query.endDate);

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      throw new BadRequestException({
        code: 'INVALID_DATE_FORMAT',
        message: '日期格式必须为 ISO 8601 (YYYY-MM-DD)',
      });
    }

    if (endDate < startDate) {
      throw new BadRequestException({
        code: 'INVALID_DATE_RANGE',
        message: '结束日期不能早于开始日期',
      });
    }

    const finalOrgId =
      !tenantContext || tenantContext.organizationType === OrganizationType.CITY
        ? query.organizationId
        : tenantContext.organizationId;

    if (query.organizationId) {
      const org = await this.prisma.organization.findUnique({ where: { id: query.organizationId } });
      if (!org) {
        throw new NotFoundException({
          code: 'ORGANIZATION_NOT_FOUND',
          message: '指定的单位不存在',
        });
      }
    }

    const cacheKey = `status-distribution-${query.startDate}-${query.endDate}-${finalOrgId || 'global'}`;
    const cached = this.cacheService.getCachedStatistics(cacheKey);
    if (cached) {
      return cached;
    }

    const baseWhere = {
      createdAt: { gte: startDate, lte: endDate },
      ...(finalOrgId && { assignedOrgId: finalOrgId }),
    };

    const completedStatuses = [ComplaintStatus.COMPLETED, ComplaintStatus.TRANSFER_COMPLETED];
    const startedStatuses = [
      ComplaintStatus.PROCESSING,
      ComplaintStatus.FEEDBACK_SUBMITTED,
      ComplaintStatus.REVIEW_APPROVED,
      ComplaintStatus.RETURNED,
      ComplaintStatus.COMPLETED,
      ComplaintStatus.TRANSFER_PROCESSING,
      ComplaintStatus.TRANSFER_FEEDBACK,
      ComplaintStatus.TRANSFER_COMPLETED,
      ComplaintStatus.EXTENSION_PENDING,
    ];
    const transferStatuses = [
      ComplaintStatus.TRANSFERRED,
      ComplaintStatus.TRANSFER_PROCESSING,
      ComplaintStatus.TRANSFER_FEEDBACK,
      ComplaintStatus.TRANSFER_COMPLETED,
    ];

    const total = await this.prisma.complaint.count({ where: baseWhere });
    if (total === 0) {
      const zeroResponse: StatusDistributionResponseDto = {
        distribution: new StatusDistributionDto(),
        total: 0,
        period: { startDate: query.startDate, endDate: query.endDate },
      };
      this.cacheService.setCachedStatistics(cacheKey, zeroResponse);
      return zeroResponse;
    }

    const notAccepted = await this.prisma.complaint.count({
      where: { ...baseWhere, status: ComplaintStatus.REGISTERED },
    });
    const notStarted = await this.prisma.complaint.count({
      where: { ...baseWhere, status: ComplaintStatus.DISPATCHED },
    });
    const started = await this.prisma.complaint.count({
      where: { ...baseWhere, status: { in: startedStatuses } },
    });
    const completed = await this.prisma.complaint.count({
      where: { ...baseWhere, status: { in: completedStatuses } },
    });
    const notCompleted = total - completed;
    const notOverdueNotCompleted = await this.prisma.complaint.count({
      where: { ...baseWhere, isOverdue: false, status: { notIn: completedStatuses } },
    });
    const overdueNotCompleted = await this.prisma.complaint.count({
      where: { ...baseWhere, isOverdue: true, status: { notIn: completedStatuses } },
    });
    const overdueCompleted = await this.prisma.complaint.count({
      where: { ...baseWhere, isOverdue: true, status: { in: completedStatuses } },
    });
    const transferred = await this.prisma.complaint.count({
      where: {
        ...baseWhere,
        OR: [
          { status: { in: transferStatuses } },
          { workflowLogs: { some: { action: 'TRANSFERRED' } } },
        ],
      },
    });
    const transferredCompleted = await this.prisma.complaint.count({
      where: {
        ...baseWhere,
        status: { in: completedStatuses },
        OR: [
          { status: { in: transferStatuses } },
          { workflowLogs: { some: { action: 'TRANSFERRED' } } },
        ],
      },
    });

    const response: StatusDistributionResponseDto = {
      distribution: {
        notAccepted,
        accepted: Math.max(0, total - notAccepted),
        notStarted,
        started,
        notCompleted,
        completed,
        notOverdueNotCompleted,
        overdueNotCompleted,
        overdueCompleted,
        transferred,
        transferredCompleted,
      },
      total,
      period: {
        startDate: query.startDate,
        endDate: query.endDate,
      },
    };

    this.cacheService.setCachedStatistics(cacheKey, response);
    return response;
  }

  /**
   * 获取百警投诉数，policeCount 为 0 或 null 时返回 null (N/A)
   */
  private async getPoliceCountWithNullHandling(
    complaintCount: number,
    orgId?: string,
  ): Promise<number | null> {
    let totalPoliceCount = 0;

    if (orgId) {
      const org = await this.prisma.organization.findUnique({
        where: { id: orgId },
        select: { policeCount: true },
      });
      totalPoliceCount = org?.policeCount || 0;
    } else {
      const orgs = await this.prisma.organization.findMany({
        select: { policeCount: true },
      });
      totalPoliceCount = orgs.reduce((sum, o) => sum + (o.policeCount || 0), 0);
    }

    if (totalPoliceCount === 0) return null;
    return Math.round((complaintCount / totalPoliceCount) * 100 * 100) / 100;
  }

  /**
   * 获取环比，上期数据不足时返回 null
   */
  private async getMomChangeWithNullHandling(
    query: StatisticsQueryDto,
    orgId?: string,
  ): Promise<number | null> {
    const startDate = new Date(query.startDate);
    const endDate = new Date(query.endDate);
    const daysInPeriod = (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24);

    const prevStartDate = new Date(startDate);
    prevStartDate.setDate(prevStartDate.getDate() - daysInPeriod);
    const prevEndDate = new Date(startDate);
    prevEndDate.setDate(prevEndDate.getDate() - 1);

    const whereCondition = { assignedOrgId: orgId, ...(query.category && { category: query.category as PrismaComplaintCategory }) };
    const prevCount = await this.prisma.complaint.count({
      where: { createdAt: { gte: prevStartDate, lte: prevEndDate }, ...whereCondition },
    });

    if (prevCount === 0) return null; // 历史数据不足

    const currentCount = await this.prisma.complaint.count({
      where: { createdAt: { gte: startDate, lte: endDate }, ...whereCondition },
    });

    return Math.round(((currentCount - prevCount) / prevCount) * 100 * 100) / 100;
  }

  /**
   * 获取同比，去年同期数据不足时返回 null
   */
  private async getYoyChangeWithNullHandling(
    query: StatisticsQueryDto,
    orgId?: string,
  ): Promise<number | null> {
    const startDate = new Date(query.startDate);
    const endDate = new Date(query.endDate);

    const prevYear = new Date(startDate);
    prevYear.setFullYear(prevYear.getFullYear() - 1);
    const prevYearEnd = new Date(endDate);
    prevYearEnd.setFullYear(prevYearEnd.getFullYear() - 1);

    const whereCondition = { assignedOrgId: orgId, ...(query.category && { category: query.category as PrismaComplaintCategory }) };
    const prevCount = await this.prisma.complaint.count({
      where: { createdAt: { gte: prevYear, lte: prevYearEnd }, ...whereCondition },
    });

    if (prevCount === 0) return null; // 去年同期数据不足

    const currentCount = await this.prisma.complaint.count({
      where: { createdAt: { gte: startDate, lte: endDate }, ...whereCondition },
    });

    return Math.round(((currentCount - prevCount) / prevCount) * 100 * 100) / 100;
  }

  private async calculateRepeatComplaints(baseWhere: any): Promise<number> {
    // 使用 Prisma groupBy 找出有重复投诉的投诉人数
    const complaintsByPhone = await this.prisma.complaint.groupBy({
      by: ['complainantPhone'],
      where: { ...baseWhere, complainantPhone: { not: null } },
      _count: { _all: true },
    });

    const complaintsByIdCard = await this.prisma.complaint.groupBy({
      by: ['complainantIdCard'],
      where: { ...baseWhere, complainantIdCard: { not: null } },
      _count: { _all: true },
    });

    // 计算总重复投诉数（每个重复投诉人的超过 1 的部分）
    const phoneRepeatCount = complaintsByPhone
      .filter((group) => (group._count?._all || 0) > 1)
      .reduce((sum, group) => sum + ((group._count?._all || 0) - 1), 0);
    const idCardRepeatCount = complaintsByIdCard
      .filter((group) => (group._count?._all || 0) > 1)
      .reduce((sum, group) => sum + ((group._count?._all || 0) - 1), 0);

    return phoneRepeatCount + idCardRepeatCount;
  }

  private async calculateMomChange(query: StatisticsQueryDto, orgId?: string): Promise<number> {
    const startDate = new Date(query.startDate);
    const endDate = new Date(query.endDate);
    const daysInPeriod = (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24);

    const prevStartDate = new Date(startDate);
    prevStartDate.setDate(prevStartDate.getDate() - daysInPeriod);
    const prevEndDate = new Date(startDate);
    prevEndDate.setDate(prevEndDate.getDate() - 1);

    const whereCondition = { assignedOrgId: orgId, ...(query.category && { category: query.category as PrismaComplaintCategory }) };
    const currentCount = await this.prisma.complaint.count({
      where: { createdAt: { gte: startDate, lte: endDate }, ...whereCondition },
    });
    const prevCount = await this.prisma.complaint.count({
      where: { createdAt: { gte: prevStartDate, lte: prevEndDate }, ...whereCondition },
    });

    return prevCount > 0 ? ((currentCount - prevCount) / prevCount) * 100 : 0;
  }

  private async calculateYoyChange(query: StatisticsQueryDto, orgId?: string): Promise<number> {
    const startDate = new Date(query.startDate);
    const endDate = new Date(query.endDate);

    const prevYear = new Date(startDate);
    prevYear.setFullYear(prevYear.getFullYear() - 1);
    const prevYearEnd = new Date(endDate);
    prevYearEnd.setFullYear(prevYearEnd.getFullYear() - 1);

    const whereCondition = { assignedOrgId: orgId, ...(query.category && { category: query.category as PrismaComplaintCategory }) };
    const currentCount = await this.prisma.complaint.count({
      where: { createdAt: { gte: startDate, lte: endDate }, ...whereCondition },
    });
    const prevCount = await this.prisma.complaint.count({
      where: { createdAt: { gte: prevYear, lte: prevYearEnd }, ...whereCondition },
    });

    return prevCount > 0 ? ((currentCount - prevCount) / prevCount) * 100 : 0;
  }

  private async calculateProportion(baseWhere: any): Promise<number> {
    const totalCount = await this.prisma.complaint.count({ where: baseWhere });
    const globalCount = await this.prisma.complaint.count({});
    return globalCount > 0 ? (totalCount / globalCount) * 100 : 0;
  }

  private async calculateComplaintsPerHundredOfficers(complaintCount: number, orgId?: string): Promise<number> {
    let totalPoliceCount = 0;

    if (orgId) {
      // 组织级用户：只计算该组织的警力人数
      const org = await this.prisma.organization.findUnique({
        where: { id: orgId },
        select: { policeCount: true },
      });
      totalPoliceCount = org?.policeCount || 0;
    } else {
      // 城市级用户：计算所有组织的总警力人数
      const orgs = await this.prisma.organization.findMany({
        select: { policeCount: true },
      });
      totalPoliceCount = orgs.reduce((sum, org) => sum + (org.policeCount || 0), 0);
    }

    if (totalPoliceCount === 0) return 0;
    return (complaintCount / totalPoliceCount) * 100;
  }

  async getCategoryMatrix(query: CategoryMatrixQueryDto, tenantOrgId?: string): Promise<CategoryMatrixResponseDto> {
    // 验证日期格式和范围
    const startDate = new Date(query.startDate);
    const endDate = new Date(query.endDate);

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      throw new BadRequestException({
        code: 'INVALID_DATE_FORMAT',
        message: '日期格式不符合 ISO 8601',
      });
    }

    if (endDate < startDate) {
      throw new BadRequestException({
        code: 'INVALID_DATE_RANGE',
        message: '结束日期不能早于开始日期',
      });
    }

    // 生成缓存 key
    const finalOrgId = tenantOrgId || query.organizationId;
    const cacheKey = `category-matrix-${query.startDate}-${query.endDate}-${finalOrgId || 'global'}`;
    const cached = this.cacheService.getCachedStatistics(cacheKey);
    if (cached) return cached;

    // 7 个投诉类别及其中文名称
    const categories = [
      'LAW_ENFORCEMENT',
      'TRAFFIC',
      'SERVICE_WINDOW',
      'NOISE',
      'DOG_MANAGEMENT',
      'FIRE_SAFETY',
      'OTHER',
    ];

    const categoryNames = [
      '执法办案',
      '交通管理',
      '窗口服务',
      '噪音扰民',
      '犬只管理',
      '消防',
      '其他',
    ];

    // 查询聚合数据
    const groupByResults = await this.prisma.complaint.groupBy({
      by: ['assignedOrgId', 'category'],
      where: {
        createdAt: { gte: startDate, lte: endDate },
        ...(finalOrgId && { assignedOrgId: finalOrgId }),
      },
      _count: { id: true },
    });

    // 获取所有相关的组织
    const orgIds = [...new Set(groupByResults.map(r => r.assignedOrgId).filter((id): id is string => !!id))];
    const organizations = await this.prisma.organization.findMany({
      where: { id: { in: orgIds } },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });

    // 构建矩阵数据
    const matrix: number[][] = [];
    const organizationNames: string[] = [];
    const totals = { byOrganization: [] as number[], byCategory: Array(7).fill(0), grand: 0 };

    organizations.forEach(org => {
      organizationNames.push(org.name);
      const row: number[] = [];
      let rowTotal = 0;

      categories.forEach((cat, catIndex) => {
        const count = groupByResults.find(r => r.assignedOrgId === org.id && r.category === cat)?._count?.id || 0;
        row.push(count);
        rowTotal += count;
        totals.byCategory[catIndex] += count;
        totals.grand += count;
      });

      totals.byOrganization.push(rowTotal);
      matrix.push(row);
    });

    const response: CategoryMatrixResponseDto = {
      organizations: organizationNames,
      categories: categoryNames,
      matrix,
      totals,
    };

    // 缓存结果
    this.cacheService.setCachedStatistics(cacheKey, response);
    return response;
  }
}
