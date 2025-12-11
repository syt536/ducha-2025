import { IsString, IsISO8601, IsOptional, IsEnum } from 'class-validator';

export class ExportAllReportDto {
  @IsString()
  @IsISO8601()
  startDate!: string;

  @IsString()
  @IsISO8601()
  endDate!: string;

  @IsOptional()
  @IsEnum(['xlsx', 'csv'])
  format?: 'xlsx' | 'csv';
}
