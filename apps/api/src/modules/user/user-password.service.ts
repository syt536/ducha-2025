import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PasswordService } from '../auth/password.service';
import { TokenBlacklistService } from '../auth/token-blacklist.service';
import {
  UserRole,
  generateRandomPassword,
} from '@minyisuqiu/shared';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { ResetPasswordResponseDto } from './dto/reset-password-response.dto';

/**
 * 用户密码服务
 * 负责密码重置和生成
 */
@Injectable()
export class UserPasswordService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
    private readonly tokenBlacklistService: TokenBlacklistService,
  ) {}

  /**
   * 重置指定用户密码
   * AC1: 管理员重置密码后强制目标用户下线
   * AC2: 不能重置当前登录用户的密码
   */
  async resetPassword(
    operator: AuthenticatedUser,
    userId: string,
  ): Promise<ResetPasswordResponseDto> {
    // AC2: 不能重置当前登录用户
    if (operator.userId === userId) {
      throw new BadRequestException('不能重置当前登录用户的密码');
    }

    const targetUser = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        organizationId: true,
      },
    });

    if (!targetUser) {
      throw new NotFoundException('用户不存在或无权访问');
    }

    // AC4: 分县局管理员只能重置本单位用户密码
    if (
      operator.role === UserRole.DISTRICT_ADMIN &&
      operator.organizationId !== targetUser.organizationId
    ) {
      throw new ForbiddenException('用户不存在或无权访问');
    }

    // 生成强密码
    const newPassword = this.generateStrongPassword();
    const hashedPassword = await this.passwordService.hashPassword(newPassword);

    // 更新密码
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        password: hashedPassword,
      },
    });

    // AC1: 强制目标用户下线
    const expiresAt = this.tokenBlacklistService.getDefaultExpirationDate();
    this.tokenBlacklistService.blacklistUser(userId, expiresAt);

    return new ResetPasswordResponseDto({
      newPassword,
      message: '密码重置成功,请尽快通知用户并提醒其首次登录后修改密码',
    });
  }

  /**
   * 生成符合复杂度要求的强密码
   * AC4: 密码必须满足复杂度要求 (8位,大小写+数字)
   */
  private generateStrongPassword(): string {
    let password = generateRandomPassword(8);
    let validation = this.passwordService.validatePasswordStrength(password);

    // 最多尝试5次生成
    let guard = 0;
    while (!validation.isValid && guard < 5) {
      password = generateRandomPassword(8);
      validation = this.passwordService.validatePasswordStrength(password);
      guard += 1;
    }

    if (!validation.isValid) {
      throw new BadRequestException(validation.errors.join('; '));
    }

    return password;
  }
}
