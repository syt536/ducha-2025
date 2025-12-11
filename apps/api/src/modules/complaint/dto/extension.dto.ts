import { IsString, MinLength, IsDateString } from 'class-validator';

/**
 * DTO for creating an extension request
 * AC2, AC4: 延期原因最少20字，预计完成时间必须晚于当前deadline
 */
export class CreateExtensionDto {
  @IsString()
  @MinLength(20, { message: '延期原因至少20字' })
  reason!: string;

  @IsDateString({}, { message: '预计完成时间格式不正确' })
  expectedDeadline!: string;
}

/**
 * DTO for rejecting an extension request
 * AC7: 拒绝原因最少10字
 */
export class RejectExtensionDto {
  @IsString()
  @MinLength(10, { message: '拒绝原因至少10字' })
  reason!: string;
}
