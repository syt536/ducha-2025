import { IsNotEmpty, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class TransferComplaintDto {
  @IsUUID()
  @IsNotEmpty({ message: '移交部门不能为空' })
  transferredOrgId!: string;

  @IsString()
  @IsNotEmpty({ message: '移交原因不能为空' })
  @MinLength(10, { message: '移交原因至少 10 字' })
  @MaxLength(500, { message: '移交原因不能超过 500 字' })
  reason!: string;
}
