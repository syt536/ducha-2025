import { IsString, IsNotEmpty, MaxLength, IsOptional, IsArray, IsUUID } from 'class-validator';

/**
 * TransferFeedbackDto - 移交反馈DTO
 *
 * AC5: 提交移交反馈
 * - feedbackContent: 处理结果（必填，最多2000字）
 * - attachmentIds: 附件ID列表（可选）
 */
export class TransferFeedbackDto {
  @IsString({ message: '处理结果必须是字符串' })
  @IsNotEmpty({ message: '处理结果不能为空' })
  @MaxLength(2000, { message: '处理结果最多2000字' })
  feedbackContent!: string;

  @IsOptional()
  @IsArray({ message: '附件ID列表必须是数组' })
  @IsUUID('4', { each: true, message: '附件ID必须是有效的UUID' })
  attachmentIds?: string[];
}
