import { IsEnum, IsOptional, IsUUID, IsBoolean } from 'class-validator';
import { OrganizationType, OrgStatus } from '@minyisuqiu/shared';
import { Transform } from 'class-transformer';

export class OrganizationQueryDto {
  @IsOptional()
  @IsEnum(OrganizationType, { message: '无效的组织类型' })
  type?: OrganizationType;

  @IsOptional()
  @IsEnum(OrgStatus, { message: '无效的状态值' })
  status?: OrgStatus;

  @IsOptional()
  @IsUUID('4', { message: '无效的上级部门ID' })
  parentId?: string;

  @IsOptional()
  @IsBoolean({ message: 'activeOnly 必须是布尔值' })
  @Transform(({ value }) => value === 'true' || value === true)
  activeOnly?: boolean;
}
