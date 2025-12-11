import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ComplaintChannel, ComplaintCategory } from '@minyisuqiu/shared';

/**
 * CreateComplaintDto
 *
 * AC3: 对姓名/电话/身份证/类别/渠道/详情等字段进行严格校验
 */
export class CreateComplaintDto {
  @IsString()
  @MinLength(2)
  @MaxLength(50)
  complainantName!: string;

  @IsOptional()
  @IsString()
  @Matches(/^1[3-9]\d{9}$/, {
    message: '联系电话格式不正确，应为 11 位国内手机号',
  })
  complainantPhone?: string;

  @IsOptional()
  @IsString()
  @Matches(/^(?:\d{15}|\d{18})$/, {
    message: '身份证号格式不正确，应为 15 或 18 位数字',
  })
  complainantIdCard?: string;

  @IsEnum(ComplaintChannel)
  channel!: ComplaintChannel;

  @IsEnum(ComplaintCategory)
  category!: ComplaintCategory;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  location?: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(10, {
    message: '投诉详情至少需要 10 个字符',
  })
  @MaxLength(5000, {
    message: '投诉详情最多支持 5000 个字符',
  })
  content!: string;
}
