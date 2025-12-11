import { IsISO8601, IsOptional, IsString, IsUUID } from 'class-validator';
import { IsDateRange } from '../../../common/decorators/is-date-range.decorator';

export class StatusDistributionQueryDto {
  @IsString()
  @IsISO8601()
  startDate: string = '';

  @IsString()
  @IsISO8601()
  @IsDateRange('startDate', { message: '结束日期不能早于开始日期' })
  endDate: string = '';

  @IsOptional()
  @IsUUID()
  organizationId?: string;
}
