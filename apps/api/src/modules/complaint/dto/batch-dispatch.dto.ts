import { IsArray, ArrayNotEmpty, IsUUID, IsOptional, IsString } from 'class-validator';
import type { BatchDispatchResult } from '@minyisuqiu/shared';

export class BatchDispatchDto {
  @IsArray()
  @ArrayNotEmpty({ message: '至少选择一条投诉' })
  @IsUUID('4', { each: true, message: '投诉ID格式不正确' })
  complaintIds!: string[];

  @IsUUID('4', { message: '责任单位ID格式不正确' })
  organizationId!: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export type BatchDispatchApiResult = BatchDispatchResult;
