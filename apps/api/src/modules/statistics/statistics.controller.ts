import { Controller, Get, Query, UseGuards, Response, Req } from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentTenant } from '../../common/decorators/current-tenant.decorator';
import { StatisticsService } from './statistics.service';
import { CacheService } from './cache.service';
import { ReportService } from './services/report.service';
import type {
  StatisticsOverviewDto,
  CategoryMatrixResponseDto,
  ComprehensiveStatisticsResponseDto,
  StatusDistributionResponseDto,
} from './dto';
import {
  StatisticsQueryDto,
  ExportAllReportDto,
  CategoryMatrixQueryDto,
  ComprehensiveStatisticsQueryDto,
  StatusDistributionQueryDto,
} from './dto';
import type { TenantContext } from '@minyisuqiu/shared';

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  code?: string;
  message?: string;
  timestamp?: string;
}

@Controller('statistics')
@UseGuards(JwtAuthGuard)
export class StatisticsController {
  constructor(
    private readonly statisticsService: StatisticsService,
    private readonly cacheService: CacheService,
    private readonly reportService: ReportService,
  ) {}

  @Get('overview')
  async getOverview(
    @Query() query: StatisticsQueryDto,
    @CurrentTenant() organizationId?: string,
  ): Promise<ApiResponse<StatisticsOverviewDto>> {
    try {
      // Validate date range
      const startDate = new Date(query.startDate);
      const endDate = new Date(query.endDate);

      if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
        return {
          success: false,
          code: 'INVALID_DATE_FORMAT',
          message: '日期格式必须为 ISO 8601 (YYYY-MM-DD)',
          timestamp: new Date().toISOString(),
        };
      }

      if (endDate < startDate) {
        return {
          success: false,
          code: 'INVALID_DATE_RANGE',
          message: '结束日期不能早于开始日期',
          timestamp: new Date().toISOString(),
        };
      }

      // Generate cache key
      const cacheKey = this.cacheService.generateCacheKey(
        'overview',
        organizationId || query.organizationId,
        query.category,
        `${query.startDate}_${query.endDate}`,
      );

      // Check cache
      const cachedData = this.cacheService.getCachedStatistics(cacheKey);
      if (cachedData) {
        return { success: true, data: cachedData };
      }

      // Calculate statistics
      const result = await this.statisticsService.calculateOverview(query, organizationId);

      // Cache the result
      this.cacheService.setCachedStatistics(cacheKey, result);

      return { success: true, data: result };
    } catch (error: any) {
      const errorCode = error.code || 'DATABASE_ERROR';
      const errorMsg = error.message || '统计数据计算失败';

      return {
        success: false,
        code: errorCode,
        message: errorMsg,
        timestamp: new Date().toISOString(),
      };
    }
  }

  @Get('category-matrix')
  async getCategoryMatrix(
    @Query() query: CategoryMatrixQueryDto,
    @CurrentTenant() organizationId?: string,
  ): Promise<ApiResponse<CategoryMatrixResponseDto>> {
    try {
      const result = await this.statisticsService.getCategoryMatrix(query, organizationId);
      return { success: true, data: result };
    } catch (error: any) {
      const errorCode = error.code || 'DATABASE_ERROR';
      const errorMsg = error.message || '分类统计计算失败';

      return {
        success: false,
        code: errorCode,
        message: errorMsg,
        timestamp: new Date().toISOString(),
      };
    }
  }

  @Get('comprehensive')
  async getComprehensive(
    @Query() query: ComprehensiveStatisticsQueryDto,
    @CurrentTenant() organizationId?: string,
  ): Promise<ApiResponse<ComprehensiveStatisticsResponseDto>> {
    try {
      const result = await this.statisticsService.getComprehensiveStatistics(query, organizationId);
      return { success: true, data: result };
    } catch (error: any) {
      const errorCode = error.response?.code || error.code || 'DATABASE_ERROR';
      const errorMsg = error.response?.message || error.message || '综合统计计算失败';

      return {
        success: false,
        code: errorCode,
        message: errorMsg,
        timestamp: new Date().toISOString(),
      };
    }
  }

  @Get('status-distribution')
  async getStatusDistribution(
    @Query() query: StatusDistributionQueryDto,
    @CurrentTenant() tenant?: TenantContext,
  ): Promise<ApiResponse<StatusDistributionResponseDto>> {
    try {
      const result = await this.statisticsService.getStatusDistribution(query, tenant);
      return { success: true, data: result };
    } catch (error: any) {
      const errorCode = error.response?.code || error.code || 'DATABASE_ERROR';
      const errorMsg = error.response?.message || error.message || '状态统计计算失败';

      return {
        success: false,
        code: errorCode,
        message: errorMsg,
        timestamp: new Date().toISOString(),
      };
    }
  }

  @Get('export/all')
  async exportAll(
    @Query() query: ExportAllReportDto,
    @CurrentTenant() tenantContext?: any,
    @Req() req?: Request,
    @Response() res?: any,
  ): Promise<void> {
    try {
      const result = await this.reportService.exportAllComplaints(
        query,
        tenantContext || {},
        req?.ip,
      );

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${encodeURIComponent(result.filename)}"`,
      );
      res.send(result.buffer);
    } catch (error: any) {
      const statusCode = error.status || 400;
      const response = {
        success: false,
        code: error.code || 'EXPORT_FAILED',
        message: error.message || '导出失败',
        timestamp: new Date().toISOString(),
      };
      res.status(statusCode).json(response);
    }
  }

  @Get('export/category-matrix')
  async exportCategoryMatrix(
    @Query() query: CategoryMatrixQueryDto,
    @CurrentTenant() tenantContext?: any,
    @Req() req?: Request,
    @Response() res?: any,
  ): Promise<void> {
    try {
      const result = await this.reportService.exportCategoryMatrix(
        query,
        tenantContext || {},
        req?.ip,
      );

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${encodeURIComponent(result.filename)}"`,
      );
      res.send(result.buffer);
    } catch (error: any) {
      const statusCode = error.status || 400;
      const response = {
        success: false,
        code: error.code || 'EXPORT_FAILED',
        message: error.message || '导出失败',
        timestamp: new Date().toISOString(),
      };
      res.status(statusCode).json(response);
    }
  }
}
