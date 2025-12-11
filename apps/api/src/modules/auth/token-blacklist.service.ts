import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

interface TokenBlacklistEntry {
  key: string;
  userId: string;
  expiresAt: number;
  revokedAt: Date;
  type: 'token' | 'user';
}

/**
 * Token 黑名单服务
 * - 支持基于 Token 字符串或用户维度的撤销
 * - 通过惰性清理方式移除过期条目
 */
@Injectable()
export class TokenBlacklistService {
  private readonly logger = new Logger(TokenBlacklistService.name);
  private readonly tokenEntries = new Map<string, TokenBlacklistEntry>();
  private readonly userEntries = new Map<string, TokenBlacklistEntry>();
  private readonly defaultTtlMs: number;

  constructor(configService: ConfigService) {
    const expiresIn = configService.get<string>('JWT_EXPIRES_IN') ?? '8h';
    this.defaultTtlMs = this.parseExpiresToMs(expiresIn);
  }

  /**
   * 将 Token 加入黑名单
   */
  add(token: string, userId: string, expiresAt: Date): void {
    const normalized = this.normalizeKey(token);
    if (!normalized) {
      this.logger.debug(`Skip blacklist due to empty token for user ${userId}`);
      return;
    }
    this.tokenEntries.set(normalized, {
      key: normalized,
      userId,
      expiresAt: expiresAt.getTime(),
      revokedAt: new Date(),
      type: 'token',
    });
    this.cleanupExpired();
  }

  /**
   * 以用户维度撤销会话 (用于管理员强制下线)
   */
  blacklistUser(userId: string, expiresAt?: Date): void {
    const entryExpiresAt = (expiresAt ?? this.getDefaultExpirationDate()).getTime();
    this.userEntries.set(userId, {
      key: userId,
      userId,
      expiresAt: entryExpiresAt,
      revokedAt: new Date(),
      type: 'user',
    });
    this.cleanupExpired();
  }

  /**
   * 判断 Token 是否已被撤销
   */
  isBlacklisted(token: string): boolean {
    const normalized = this.normalizeKey(token);
    if (!normalized) {
      return false;
    }
    this.cleanupExpired();
    return this.tokenEntries.has(normalized);
  }

  /**
   * 判断用户是否处于被撤销状态
   */
  isUserBlacklisted(userId: string): boolean {
    this.cleanupExpired();
    return this.userEntries.has(userId);
  }

  /**
   * 清除用户黑名单记录（重新登录后调用）
   */
  clearUser(userId: string): void {
    this.userEntries.delete(userId);
  }

  /**
   * 获取默认过期时间（基于 JWT 过期配置）
   */
  getDefaultExpirationDate(): Date {
    return new Date(Date.now() + this.defaultTtlMs);
  }

  private cleanupExpired(): void {
    const now = Date.now();
    for (const [key, entry] of this.tokenEntries.entries()) {
      if (entry.expiresAt <= now) {
        this.tokenEntries.delete(key);
      }
    }
    for (const [key, entry] of this.userEntries.entries()) {
      if (entry.expiresAt <= now) {
        this.userEntries.delete(key);
      }
    }
  }

  private normalizeKey(token: string | undefined | null): string | null {
    if (!token) {
      return null;
    }
    return token.trim();
  }

  private parseExpiresToMs(value: string): number {
    const match = value.match(/^(\d+)([smhd])?$/);
    if (!match) {
      // 默认 8 小时
      return 8 * 60 * 60 * 1000;
    }
    const amount = parseInt(match[1], 10);
    const unit = match[2];
    switch (unit) {
      case 's':
        return amount * 1000;
      case 'm':
        return amount * 60 * 1000;
      case 'h':
        return amount * 60 * 60 * 1000;
      case 'd':
        return amount * 24 * 60 * 60 * 1000;
      default:
        // 没有单位时，默认视为秒
        return amount * 1000;
    }
  }
}
