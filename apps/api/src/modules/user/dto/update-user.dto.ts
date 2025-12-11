import {
  IsOptional,
  IsString,
  MaxLength,
  IsEnum,
  IsEmail,
} from 'class-validator';
import { UserRole, UserStatus } from '@minyisuqiu/shared';

/**
 * 用户信息更新 DTO
 *
 * 可修改字段: realName, phone, email, role, status
 * 不可修改: username, organizationId (需删除重建)
 */
export class UpdateUserDto {
  @IsOptional()
  @IsString()
  @MaxLength(100, { message: '姓名不能超过100个字符' })
  realName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20, { message: '手机号不能超过20个字符' })
  phone?: string;

  @IsOptional()
  @IsEmail({}, { message: '邮箱格式不正确' })
  @MaxLength(100, { message: '邮箱不能超过100个字符' })
  email?: string;

  @IsOptional()
  @IsEnum(UserRole, { message: '角色类型不正确' })
  role?: UserRole;

  @IsOptional()
  @IsEnum(UserStatus, { message: '状态类型不正确' })
  status?: UserStatus;
}
