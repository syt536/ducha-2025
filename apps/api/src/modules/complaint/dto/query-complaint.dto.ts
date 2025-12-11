import { Type } from 'class-transformer';
import {
  IsOptional,
  IsInt,
  Min,
  Max,
  IsEnum,
  IsString,
  IsDateString,
  IsIn,
} from 'class-validator';
import type { ComplaintSortField, ComplaintSortOrder } from '@minyisuqiu/shared';
import { ComplaintStatus, ComplaintChannel, ComplaintCategory, SlaStatus } from '@minyisuqiu/shared';

/**
 * 投诉查询 DTO
 *
 * 支持的筛选条件:
 * - 分页: page, pageSize
 * - 状态筛选: status
 * - 渠道筛选: channel
 * - 类别筛选: category
 * - 关键词搜索: keyword (投诉编号、投诉人姓名、投诉内容)
 * - 时间范围: startDate, endDate
 * - 单位筛选: organizationId (市局用户可用)
 * - 排序: sortBy, sortOrder
 */
export class QueryComplaintDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number = 20;

  @IsOptional()
  @IsEnum(ComplaintStatus)
  status?: ComplaintStatus;

  @IsOptional()
  @IsEnum(ComplaintChannel)
  channel?: ComplaintChannel;

  @IsOptional()
  @IsEnum(ComplaintCategory)
  category?: ComplaintCategory;

  @IsOptional()
  @IsString()
  keyword?: string;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @IsString()
  organizationId?: string;

  @IsOptional()
  @IsIn(['complaintNo', 'createdAt'])
  sortBy?: ComplaintSortField = 'createdAt';

  @IsOptional()
  @IsIn(['asc', 'desc'])
  sortOrder?: ComplaintSortOrder = 'desc';

  /**
   * SLA状态筛选
   * - WARNING: 即将超期
   * - OVERDUE: 已超期
   */
  @IsOptional()
  @IsEnum(SlaStatus)
  slaStatus?: SlaStatus;
}
