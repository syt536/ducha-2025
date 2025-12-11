# Security Architecture

## 认证流程

```
1. 用户登录 → POST /auth/login { username, password }
2. 服务端验证 → bcrypt.compare(password, user.password)
3. 生成 JWT → { userId, roles, organizationId, exp }
4. 返回 Token → { accessToken, expiresIn: '8h' }
5. 前端存储 → localStorage.setItem('token', accessToken)
6. 后续请求 → Authorization: Bearer {token}
7. 服务端验证 → JwtAuthGuard 解析并验证 Token
```

## 授权策略

```typescript
// RBAC 权限守卫
@Injectable()
export class RolesGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.get<Role[]>('roles', context.getHandler());
    if (!requiredRoles) return true;

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    return requiredRoles.some(role => user.roles.includes(role));
  }
}

// 使用示例
@Put(':id/dispatch')
@Roles(Role.CITY_ADMIN, Role.CITY_OPERATOR)
async dispatch() { ... }
```

## 安全措施

| 威胁 | 防护措施 |
|------|----------|
| SQL 注入 | Prisma 参数化查询 |
| XSS | React 自动转义 + CSP |
| CSRF | SameSite Cookie + Token |
| 暴力破解 | 登录限流 + 账号锁定 |
| 数据泄露 | HTTPS + 数据脱敏 |
| 越权访问 | RBAC + 租户隔离 |

## 密码管理与重置机制

### 密码安全策略

```typescript
// apps/api/src/modules/auth/password.service.ts
@Injectable()
export class PasswordService {
  private readonly SALT_ROUNDS = 10;
  private readonly MIN_LENGTH = 8;
  private readonly MAX_LENGTH = 32;

  /**
   * 密码复杂度校验
   */
  validatePasswordStrength(password: string): ValidationResult {
    const errors: string[] = [];

    if (password.length < this.MIN_LENGTH) {
      errors.push(`密码长度不能少于 ${this.MIN_LENGTH} 位`);
    }
    if (password.length > this.MAX_LENGTH) {
      errors.push(`密码长度不能超过 ${this.MAX_LENGTH} 位`);
    }
    if (!/[A-Z]/.test(password)) {
      errors.push('密码必须包含至少一个大写字母');
    }
    if (!/[a-z]/.test(password)) {
      errors.push('密码必须包含至少一个小写字母');
    }
    if (!/[0-9]/.test(password)) {
      errors.push('密码必须包含至少一个数字');
    }
    // 可选：特殊字符要求（政务系统可适当放宽）
    // if (!/[!@#$%^&*]/.test(password)) {
    //   errors.push('密码必须包含至少一个特殊字符');
    // }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * 密码哈希
   */
  async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, this.SALT_ROUNDS);
  }

  /**
   * 密码验证
   */
  async verifyPassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }
}
```

### 管理员重置密码流程

由于本系统为政务内网部署，密码重置采用**管理员重置**模式而非邮件/短信验证：

```
1. 用户向本单位管理员申请重置密码（线下/电话）
2. 管理员在系统中执行密码重置操作
3. 系统生成临时密码或重置为默认密码
4. 用户首次登录后强制修改密码
```

```typescript
// apps/api/src/modules/user/user.service.ts
@Injectable()
export class UserService {
  /**
   * 管理员重置用户密码
   * 权限：SYSTEM_ADMIN, CITY_ADMIN, DISTRICT_ADMIN（仅限本单位用户）
   */
  async resetPassword(
    adminTenant: TenantContext,
    targetUserId: string
  ): Promise<{ tempPassword: string }> {
    // 1. 验证目标用户存在
    const targetUser = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      include: { organization: true }
    });

    if (!targetUser) {
      throw new NotFoundException('用户不存在');
    }

    // 2. 验证管理权限范围
    await this.validateAdminScope(adminTenant, targetUser);

    // 3. 生成临时密码（8位随机字符）
    const tempPassword = this.generateTempPassword();
    const hashedPassword = await this.passwordService.hashPassword(tempPassword);

    // 4. 更新密码并标记需要修改
    await this.prisma.user.update({
      where: { id: targetUserId },
      data: {
        password: hashedPassword,
        mustChangePassword: true,
        passwordResetAt: new Date()
      }
    });

    // 5. 记录审计日志
    await this.auditService.log({
      action: 'PASSWORD_RESET_BY_ADMIN',
      resourceType: 'user',
      resourceId: targetUserId,
      userId: adminTenant.userId,
      details: {
        targetUsername: targetUser.username,
        targetOrg: targetUser.organization.name
      }
    });

    return { tempPassword };
  }

  /**
   * 验证管理员操作范围
   */
  private async validateAdminScope(
    admin: TenantContext,
    targetUser: User
  ): Promise<void> {
    // 系统管理员可重置所有用户
    if (admin.roles.includes(Role.SYSTEM_ADMIN)) {
      return;
    }

    // 市局管理员可重置所有用户
    if (admin.roles.includes(Role.CITY_ADMIN)) {
      return;
    }

    // 分县局管理员只能重置本单位用户
    if (admin.roles.includes(Role.DISTRICT_ADMIN)) {
      if (targetUser.organizationId !== admin.organizationId) {
        throw new ForbiddenException('只能重置本单位用户的密码');
      }
      return;
    }

    throw new ForbiddenException('无权执行密码重置操作');
  }

  /**
   * 生成临时密码
   */
  private generateTempPassword(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    let password = '';
    for (let i = 0; i < 8; i++) {
      password += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return password;
  }
}
```

### 强制修改密码机制

```typescript
// apps/api/src/common/guards/password-change.guard.ts
@Injectable()
export class PasswordChangeGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    // 如果用户需要修改密码，只允许访问密码修改接口
    if (user.mustChangePassword) {
      const path = request.path;
      const allowedPaths = ['/auth/change-password', '/auth/logout'];

      if (!allowedPaths.some(p => path.includes(p))) {
        throw new ForbiddenException({
          code: 'PASSWORD_CHANGE_REQUIRED',
          message: '请先修改密码后再进行其他操作'
        });
      }
    }

    return true;
  }
}
```

### 用户自助修改密码

```typescript
// apps/api/src/modules/auth/auth.controller.ts
@Controller('auth')
export class AuthController {
  /**
   * 用户修改密码
   */
  @Put('change-password')
  @UseGuards(JwtAuthGuard)
  async changePassword(
    @CurrentUser() user: User,
    @Body() dto: ChangePasswordDto
  ): Promise<ApiResponse<void>> {
    // 1. 验证旧密码
    const isValid = await this.passwordService.verifyPassword(
      dto.oldPassword,
      user.password
    );

    if (!isValid) {
      throw new BadRequestException('原密码错误');
    }

    // 2. 验证新密码强度
    const validation = this.passwordService.validatePasswordStrength(dto.newPassword);
    if (!validation.isValid) {
      throw new BadRequestException(validation.errors.join('; '));
    }

    // 3. 新密码不能与旧密码相同
    if (dto.oldPassword === dto.newPassword) {
      throw new BadRequestException('新密码不能与原密码相同');
    }

    // 4. 更新密码
    const hashedPassword = await this.passwordService.hashPassword(dto.newPassword);
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        password: hashedPassword,
        mustChangePassword: false,
        passwordChangedAt: new Date()
      }
    });

    // 5. 记录审计日志
    await this.auditService.log({
      action: 'PASSWORD_CHANGED',
      resourceType: 'user',
      resourceId: user.id,
      userId: user.id
    });

    return ApiResponse.success(null, '密码修改成功');
  }
}
```

### 密码安全配置

| 配置项 | 值 | 说明 |
|--------|-----|------|
| 最小长度 | 8 字符 | 政务系统基本要求 |
| 最大长度 | 32 字符 | 防止过长密码 |
| 复杂度要求 | 大写+小写+数字 | 必须包含三类字符 |
| 哈希算法 | bcrypt (cost=10) | 业界标准 |
| 临时密码有效期 | 首次登录后失效 | 强制修改 |
| 密码历史 | 可选 | 防止重复使用最近N个密码 |

---
