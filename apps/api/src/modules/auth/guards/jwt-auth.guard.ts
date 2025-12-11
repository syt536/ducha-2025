import { ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import type { Request } from 'express';
import { AuthenticatedUser } from '../interfaces/authenticated-user.interface';
import { SessionErrorCode } from '../interfaces/session.interface';
import { TokenBlacklistService } from '../token-blacklist.service';

/**
 * JWT 认证守卫
 * Story 1.7: 在 canActivate 阶段新增 Token 黑名单校验
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly tokenBlacklistService: TokenBlacklistService) {
    super();
  }

  /**
   * 处理请求验证
   * 1. 验证 JWT Token 有效性
   * 2. 额外执行黑名单校验，确保被强制下线的 Token 立即失效
   */
  override async canActivate(context: ExecutionContext): Promise<boolean> {
    const isValid = await super.canActivate(context);

    if (!isValid) {
      return false;
    }

    return this.validateSession(context);
  }

  /**
   * 黑名单校验
   */
  protected async validateSession(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>();
    const token = this.extractBearerToken(request);

    if (token && this.tokenBlacklistService.isBlacklisted(token)) {
      throw new UnauthorizedException({
        code: SessionErrorCode.TOKEN_REVOKED,
        message: 'Token 已被撤销，请重新登录',
      });
    }

    const userId = request.user?.userId;
    if (token && userId && this.tokenBlacklistService.isUserBlacklisted(userId)) {
      const expiresAt = this.tokenBlacklistService.getDefaultExpirationDate();
      this.tokenBlacklistService.add(token, userId, expiresAt);
      throw new UnauthorizedException({
        code: SessionErrorCode.SESSION_INVALIDATED,
        message: '会话已被管理员强制下线，请重新登录',
      });
    }

    return true;
  }

  /**
   * 处理认证错误
   */
  override handleRequest(err: any, user: any, info: any) {
    if (err || !user) {
      throw new UnauthorizedException({
        code: SessionErrorCode.TOKEN_EXPIRED,
        message: info?.message || '认证失败,请重新登录',
      });
    }

    return user;
  }

  private extractBearerToken(request: Request): string | null {
    const header = request?.headers?.authorization;
    if (!header) {
      return null;
    }
    const [scheme, token] = header.split(' ');
    if (scheme?.toLowerCase() !== 'bearer' || !token) {
      return null;
    }
    return token.trim();
  }
}
