import {
  IsString,
  IsNotEmpty,
  MinLength,
  MaxLength,
  Matches,
  IsOptional,
  IsEnum,
  IsUUID,
  IsEmail,
} from 'class-validator';
import { UserRole, PASSWORD_COMPLEXITY_REGEX, PASSWORD_REQUIREMENTS } from '@minyisuqiu/shared';

/**
 * 创建用户 DTO
 * AC2: 使用 class-validator 装饰器验证密码复杂度
 * AC5: 系统管理员创建新用户时必须满足复杂度要求
 */
export class CreateUserDto {
  @IsString()
  @IsNotEmpty({ message: '用户名不能为空' })
  @MinLength(4, { message: '用户名至少4个字符' })
  @MaxLength(20, { message: '用户名不能超过20个字符' })
  username!: string;

  @IsString()
  @IsNotEmpty({ message: '密码不能为空' })
  @MinLength(PASSWORD_REQUIREMENTS.MIN_LENGTH, {
    message: `密码长度至少${PASSWORD_REQUIREMENTS.MIN_LENGTH}位`,
  })
  @MaxLength(PASSWORD_REQUIREMENTS.MAX_LENGTH, {
    message: `密码长度不能超过${PASSWORD_REQUIREMENTS.MAX_LENGTH}位`,
  })
  @Matches(PASSWORD_COMPLEXITY_REGEX, {
    message: PASSWORD_REQUIREMENTS.ERROR_MESSAGE,
  })
  password!: string;

  @IsString()
  @IsNotEmpty({ message: '姓名不能为空' })
  @MaxLength(100, { message: '姓名不能超过100个字符' })
  realName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(20, { message: '手机号不能超过20个字符' })
  phone?: string;

  @IsOptional()
  @IsEmail({}, { message: '邮箱格式不正确' })
  @MaxLength(100, { message: '邮箱不能超过100个字符' })
  email?: string;

  @IsUUID('4', { message: '组织ID格式不正确' })
  organizationId!: string;

  @IsEnum(UserRole, { message: '角色类型不正确' })
  role!: UserRole;
}
