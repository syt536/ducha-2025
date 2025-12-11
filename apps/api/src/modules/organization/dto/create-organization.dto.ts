import { IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength, IsInt, Min } from 'class-validator';
import { OrganizationType } from '@minyisuqiu/shared';

export class CreateOrganizationDto {
  @IsString()
  @IsNotEmpty({ message: '部门名称不能为空' })
  @MaxLength(100, { message: '部门名称不能超过100个字符' })
  name!: string;

  @IsEnum(OrganizationType, { message: '无效的组织类型' })
  type!: OrganizationType;

  @IsOptional()
  @IsUUID('4', { message: '无效的上级部门ID' })
  parentId?: string;

  @IsOptional()
  @IsInt({ message: '警力人数必须为整数' })
  @Min(0, { message: '警力人数不能为负数' })
  policeCount?: number;

  @IsOptional()
  @IsInt({ message: '排序号必须为整数' })
  @Min(0, { message: '排序号不能为负数' })
  sortOrder?: number;
}
