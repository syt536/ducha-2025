import {
  IsBoolean,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

/**
 * ReviewComplaintDto - 审核反馈DTO
 *
 * AC3, AC4, AC5: 审核意见可选(最多500字),退回原因必填(最少10字)
 */
export class ReviewComplaintDto {
  @IsBoolean({ message: 'approved 必须是布尔值' })
  approved!: boolean;

  @IsOptional()
  @IsString({ message: '审核意见必须是字符串' })
  @MaxLength(500, { message: '审核意见最多500字' })
  comment?: string;

  @ValidateIf((o) => !o.approved)
  @IsString({ message: '退回原因必须是字符串' })
  @MinLength(10, { message: '退回原因至少10字' })
  returnReason?: string;
}
