import { IsString, IsOptional, IsISO8601 } from 'class-validator';

export class StatisticsQueryDto {
  @IsString()
  @IsISO8601()
  startDate: string = ''; // ISO 8601 format (YYYY-MM-DD)

  @IsString()
  @IsISO8601()
  endDate: string = ''; // ISO 8601 format (YYYY-MM-DD)

  @IsOptional()
  @IsString()
  organizationId?: string; // 可选：指定单位 ID

  @IsOptional()
  @IsString()
  category?: string; // 可选：投诉类别
}
