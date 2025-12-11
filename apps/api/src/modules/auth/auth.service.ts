import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import { PasswordService } from './password.service';
import { UserRole, UserStatus } from '@minyisuqiu/shared';
import { AuditService } from '../audit/audit.service';
import { CreateAuditLogDto } from '../audit/dto/create-audit-log.dto';
import { TokenBlacklistService } from './token-blacklist.service';
import type { AuditContext } from '@minyisuqiu/shared';


@Injectable()
export class AuthService {
  private static readonly INVALID_CREDENTIALS_MESSAGE = '用户名或密码错误';
  private static readonly USER_DISABLED_MESSAGE = '账号已被禁用,请联系管理员';
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly passwordService: PasswordService,
    private readonly auditService: AuditService,
    private readonly tokenBlacklistService: TokenBlacklistService,
  ) {}

  async login(
    loginDto: LoginDto,
    context?: AuditContext,
  ): Promise<{ accessToken: string; expiresIn: string }> {
    const user = await this.prisma.user.findUnique({
      where: { username: loginDto.username },
    });

    const rememberMe = loginDto.rememberMe ?? false;

    if (!user) {
      await this.logLoginFailure(loginDto.username, '用户名不存在', context, rememberMe);
      throw new UnauthorizedException(AuthService.INVALID_CREDENTIALS_MESSAGE);
    }

    if (user.status !== UserStatus.ACTIVE) {
      await this.logLoginFailure(loginDto.username, '账号已禁用', context, rememberMe);
      throw new UnauthorizedException(AuthService.USER_DISABLED_MESSAGE);
    }

    const passwordMatches = await this.passwordService.verifyPassword(
      loginDto.password,
      user.password,
    );
    if (!passwordMatches) {
      await this.logLoginFailure(loginDto.username, '密码错误', context, rememberMe);
      throw new UnauthorizedException(AuthService.INVALID_CREDENTIALS_MESSAGE);
    }

    const payload: JwtPayload = {
      sub: user.id,
      userId: user.id,
      organizationId: user.organizationId,
      role: user.role as UserRole,
    };

    const accessToken = await this.jwtService.signAsync(payload);
    const expiresIn = this.configService.get<string>('JWT_EXPIRES_IN') ?? '8h';

    await this.logLoginSuccess(user.username, user.id, user.organizationId, rememberMe, context);
    this.tokenBlacklistService.clearUser(user.id);

    return { accessToken, expiresIn };
  }

  /**
   * 修改密码
   * AC2: 验证新密码复杂度
   * AC5: 仅在用户主动修改密码时应用新规则
   *
   * @param userId 用户ID
   * @param changePasswordDto 修改密码 DTO
   */
  async changePassword(
    userId: string,
    changePasswordDto: ChangePasswordDto,
  ): Promise<void> {
    const { oldPassword, newPassword } = changePasswordDto;

    // 查找用户
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('用户不存在');
    }

    // 验证当前密码
    const passwordMatches = await this.passwordService.verifyPassword(
      oldPassword,
      user.password,
    );
    if (!passwordMatches) {
      throw new BadRequestException('当前密码错误');
    }

    // 验证新密码复杂度（双重保险，DTO 层已验证）
    const validation = this.passwordService.validatePasswordStrength(newPassword);
    if (!validation.isValid) {
      throw new BadRequestException(validation.errors.join('; '));
    }

    // 哈希新密码
    const hashedPassword = await this.passwordService.hashPassword(newPassword);

    // 更新密码
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        password: hashedPassword,
      },
    });

    await this.safeAuditLog({
      action: 'PASSWORD_CHANGED',
      resourceType: 'user',
      resourceId: userId,
      userId,
      details: {
        changedBy: userId,
        changedAt: new Date().toISOString(),
      },
    });
  }

  private async logLoginSuccess(
    username: string,
    userId: string,
    organizationId: string,
    rememberMe: boolean,
    context?: AuditContext,
  ): Promise<void> {
    await this.safeAuditLog({
      action: 'LOGIN_SUCCESS',
      resourceType: 'user',
      resourceId: userId,
      userId,
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
      details: {
        username,
        organizationId,
        result: 'success',
        rememberMe,
      },
    });
  }

  private async logLoginFailure(
    username: string,
    reason: string,
    context?: AuditContext,
    rememberMe = false,
  ): Promise<void> {
    await this.safeAuditLog({
      action: 'LOGIN_FAILED',
      resourceType: 'user',
      resourceId: username,
      userId: null,
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
      details: {
        username,
        reason,
        result: 'failed',
        rememberMe,
      },
    });
  }

  private async safeAuditLog(entry: CreateAuditLogDto): Promise<void> {
    try {
      await this.auditService.log(entry);
    } catch (error) {
      this.logger.warn(`Audit logging failed for action ${entry.action}: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }
}
