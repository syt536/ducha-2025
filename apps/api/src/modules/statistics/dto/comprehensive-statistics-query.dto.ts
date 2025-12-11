import { IsString, IsOptional, IsEnum, IsISO8601 } from 'class-validator';
import { IsDateRange } from '../../../common/decorators/is-date-range.decorator';

export enum ComplaintCategory {
  LAW_ENFORCEMENT = 'LAW_ENFORCEMENT',
  TRAFFIC = 'TRAFFIC',
  SERVICE_WINDOW = 'SERVICE_WINDOW',
  NOISE = 'NOISE',
  DOG_MANAGEMENT = 'DOG_MANAGEMENT',
  FIRE_SAFETY = 'FIRE_SAFETY',
  OTHER = 'OTHER',
}

export class ComprehensiveStatisticsQueryDto {
  @IsString()
  @IsISO8601()
  startDate: string = '';

  @IsString()
  @IsISO8601()
  @IsDateRange('startDate', { message: '结束日期不能早于开始日期' })
  endDate: string = '';

  @IsOptional()
  @IsString()
  organizationId?: string;

  @IsOptional()
  @IsEnum(ComplaintCategory, { message: '投诉类别不存在' })
  category?: ComplaintCategory;
}
