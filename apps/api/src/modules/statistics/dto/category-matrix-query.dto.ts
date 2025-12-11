import { IsString, IsOptional, IsISO8601, IsUUID } from 'class-validator';
import { IsDateRange } from '../../../common/decorators/is-date-range.decorator';

export class CategoryMatrixQueryDto {
  @IsString()
  @IsISO8601()
  startDate: string = ''; // ISO 8601 format (YYYY-MM-DD)

  @IsString()
  @IsISO8601()
  @IsDateRange('startDate', {
    message: '结束日期不能早于开始日期',
  })
  endDate: string = ''; // ISO 8601 format (YYYY-MM-DD)

  @IsOptional()
  @IsUUID()
  organizationId?: string; // 可选：分县局指定单位 ID，市局会自动填充
}
