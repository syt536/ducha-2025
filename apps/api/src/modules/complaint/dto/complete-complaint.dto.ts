import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { Satisfaction } from '@prisma/client';

/**
 * CompleteComplaintDto - 办结投诉DTO
 *
 * AC4: 办结操作执行
 * AC3: 满意度为必填项
 */
export class CompleteComplaintDto {
  @IsEnum(Satisfaction, { message: '满意度必须是 SATISFIED 或 UNSATISFIED' })
  satisfaction!: Satisfaction;

  @IsOptional()
  @IsString({ message: '办结备注必须是字符串' })
  @MaxLength(500, { message: '办结备注最多500字' })
  comment?: string;
}
