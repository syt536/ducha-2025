/**
 * UserService - 用户服务 (核心入口)
 *
 * 职责：用户创建、更新、强制下线
 * 查询功能委托给 UserQueryService
 * 密码功能委托给 UserPasswordService
 * 组织功能委托给 UserOrganizationService
 * 权限校验委托给 UserPermissionService
 */
import {
  Injectable,
  ConflictException,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PasswordService } from '../auth/password.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserRole, UserStatus, TenantContext } from '@minyisuqiu/shared';
import { TokenBlacklistService } from '../auth/token-blacklist.service';
import { AuditService } from '../audit/audit.service';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { CreateAuditLogDto } from '../audit/dto/create-audit-log.dto';
import { ListUsersQueryDto } from './dto/list-users.query.dto';
import { ResetPasswordResponseDto } from './dto/reset-password-response.dto';
import { UserPermissionService } from './user-permission.service';
import { UserPasswordService } from './user-password.service';
import { UserOrganizationService } from './user-organization.service';
import { UserQueryService } from './user-query.service';
import type { AuditContext } from '@minyisuqiu/shared';

const USER_SELECT = {
  id: true,
  username: true,
  realName: true,
  phone: true,
  email: true,
  organizationId: true,
  role: true,
  status: true,
  createdAt: true,
};

@Injectable()
export class UserService {
  private readonly logger = new Logger(UserService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
    private readonly tokenBlacklistService: TokenBlacklistService,
    private readonly auditService: AuditService,
    private readonly userPermissionService: UserPermissionService,
    private readonly userPasswordService: UserPasswordService,
    private readonly userOrganizationService: UserOrganizationService,
    private readonly userQueryService: UserQueryService,
  ) {}

  async create(operator: AuthenticatedUser, createUserDto: CreateUserDto) {
    const { password, username, role, organizationId, ...userData } = createUserDto;

    await this.userPermissionService.ensureOrganizationScope(operator, organizationId);
    this.userPermissionService.ensureRoleAssignment(operator, role);

    const validation = this.passwordService.validatePasswordStrength(password);
    if (!validation.isValid) {
      throw new BadRequestException(validation.errors.join('; '));
    }

    const existingUser = await this.prisma.user.findUnique({ where: { username } });
    if (existingUser) {
      throw new ConflictException('用户名已存在');
    }

    const hashedPassword = await this.passwordService.hashPassword(password);

    return this.prisma.user.create({
      data: {
        username,
        password: hashedPassword,
        status: UserStatus.ACTIVE,
        role,
        organizationId,
        ...userData,
      },
      select: USER_SELECT,
    });
  }

  async resetPassword(
    operator: AuthenticatedUser,
    userId: string,
  ): Promise<ResetPasswordResponseDto> {
    const result = await this.userPasswordService.resetPassword(operator, userId);

    const targetUser = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { username: true, organizationId: true },
    });

    if (targetUser) {
      await this.safeAuditLog({
        action: 'PASSWORD_RESET',
        resourceType: 'user',
        resourceId: userId,
        userId: operator.userId,
        details: {
          targetUsername: targetUser.username,
          targetOrganizationId: targetUser.organizationId,
          operatorOrganizationId: operator.organizationId,
        },
      });
    }

    return result;
  }

  // 委托方法
  async findAll(operator: AuthenticatedUser, query: ListUsersQueryDto, tenant?: TenantContext) {
    return this.userQueryService.findAll(operator, query, tenant);
  }

  async getMeta(operator: AuthenticatedUser) {
    return this.userQueryService.getMeta(operator);
  }

  async update(operator: AuthenticatedUser, userId: string, updateUserDto: UpdateUserDto) {
    const targetUser = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, username: true, organizationId: true, role: true, status: true },
    });

    if (!targetUser) throw new NotFoundException('用户不存在');

    if (operator.role === UserRole.DISTRICT_ADMIN && operator.organizationId !== targetUser.organizationId) {
      throw new ForbiddenException('无权访问该用户');
    }

    if (updateUserDto.role) {
      if (operator.userId === userId) throw new ForbiddenException('不能修改自己的角色');
      this.userPermissionService.ensureRoleAssignment(operator, updateUserDto.role);
    }

    if (updateUserDto.status === UserStatus.DISABLED && operator.userId === userId) {
      throw new BadRequestException('不能禁用当前登录用户');
    }

    const previousStatus = targetUser.status;

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        realName: updateUserDto.realName ?? undefined,
        phone: updateUserDto.phone ?? undefined,
        email: updateUserDto.email ?? undefined,
        ...(updateUserDto.role ? { role: updateUserDto.role } : {}),
        ...(updateUserDto.status ? { status: updateUserDto.status } : {}),
      },
      select: USER_SELECT,
    });

    if (previousStatus === UserStatus.ACTIVE && updateUserDto.status === UserStatus.DISABLED) {
      const expiresAt = this.tokenBlacklistService.getDefaultExpirationDate();
      this.tokenBlacklistService.blacklistUser(userId, expiresAt);
      this.logger.log(`用户 ${targetUser.username} 已禁用并强制下线`);
    }

    return updated;
  }

  async forceLogout(admin: AuthenticatedUser, targetUserId: string, context?: AuditContext): Promise<void> {
    if (admin.userId === targetUserId) throw new BadRequestException('不能强制下线自己');

    const targetUser = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, username: true, organizationId: true, status: true },
    });

    if (!targetUser) throw new NotFoundException('用户不存在');
    if (targetUser.status !== UserStatus.ACTIVE) {
      throw new BadRequestException('仅可强制下线处于 ACTIVE 状态的用���');
    }

    const isAdmin = [UserRole.SYSTEM_ADMIN, UserRole.CITY_ADMIN, UserRole.DISTRICT_ADMIN].includes(admin.role);
    if (!isAdmin) throw new ForbiddenException('当前账号无权执行强制下线');

    if (admin.role === UserRole.DISTRICT_ADMIN && admin.organizationId !== targetUser.organizationId) {
      throw new ForbiddenException('DISTRICT_ADMIN 只能强制下线本单位用户');
    }

    const expiresAt = this.tokenBlacklistService.getDefaultExpirationDate();
    this.tokenBlacklistService.blacklistUser(targetUserId, expiresAt);

    await this.safeAuditLog({
      action: 'FORCE_LOGOUT',
      resourceType: 'user',
      resourceId: targetUser.id,
      userId: admin.userId,
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
      details: {
        targetUsername: targetUser.username,
        targetOrganizationId: targetUser.organizationId,
        operatorOrganizationId: admin.organizationId,
      },
    });
  }

  async disableByOrganization(organizationId: string): Promise<string[]> {
    return this.userOrganizationService.disableByOrganization(organizationId);
  }

  private async safeAuditLog(entry: CreateAuditLogDto): Promise<void> {
    try {
      await this.auditService.log(entry);
    } catch (error) {
      this.logger.warn(`Audit logging failed: ${error instanceof Error ? error.message : 'Unknown'}`);
    }
  }
}
