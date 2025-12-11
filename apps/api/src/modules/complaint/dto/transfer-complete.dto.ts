import { IsString, IsOptional, MaxLength } from 'class-validator';

/**
 * TransferCompleteDto - 移交办结DTO
 *
 * AC4: 办结移交投诉
 * AC7: PUT /api/complaints/:id/transfer-complete 请求体
 * - comment: 审核意见（可选，最多500字）
 */
export class TransferCompleteDto {
  @IsOptional()
  @IsString({ message: '审核意见必须是字符串' })
  @MaxLength(500, { message: '审核意见最多500字' })
  comment?: string;
}
