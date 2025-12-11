import {
  IsString,
  IsNotEmpty,
  MinLength,
  MaxLength,
  Matches,
} from 'class-validator';
import { PASSWORD_COMPLEXITY_REGEX, PASSWORD_REQUIREMENTS } from '../password.service';

/**
 * 修改密码 DTO
 * AC2: 使用 class-validator 装饰器验证密码复杂度
 * AC5: 仅在用户主动修改密码时应用新规则
 */
export class ChangePasswordDto {
  @IsString()
  @IsNotEmpty({ message: '当前密码不能为空' })
  oldPassword!: string;

  @IsString()
  @IsNotEmpty({ message: '新密码不能为空' })
  @MinLength(PASSWORD_REQUIREMENTS.MIN_LENGTH, {
    message: `密码长度至少${PASSWORD_REQUIREMENTS.MIN_LENGTH}位`,
  })
  @MaxLength(PASSWORD_REQUIREMENTS.MAX_LENGTH, {
    message: `密码长度不能超过${PASSWORD_REQUIREMENTS.MAX_LENGTH}位`,
  })
  @Matches(PASSWORD_COMPLEXITY_REGEX, {
    message: PASSWORD_REQUIREMENTS.ERROR_MESSAGE,
  })
  newPassword!: string;
}
