/**
 * 会话验证接口
 * AC4: 后端支持强制下线机制(为 Story 1.7 预留)
 *
 * 本接口定义了会话验证的契约,为后续 Story 1.7 管理员强制下线功能做准备
 */

/**
 * 会话验证结果
 */
export interface SessionValidationResult {
  /**
   * 会话是否有效
   */
  isValid: boolean;

  /**
   * 无效原因代码
   * - SESSION_EXPIRED: 前端超时(30分钟无活动)
   * - SESSION_INVALIDATED: 后端强制下线
   * - TOKEN_EXPIRED: JWT 本身过期(8小时)
   */
  reason?: 'SESSION_EXPIRED' | 'SESSION_INVALIDATED' | 'TOKEN_EXPIRED';

  /**
   * 详细消息(可选)
   */
  message?: string;
}

/**
 * 会话验证器接口
 * AC4: JwtAuthGuard 中预留会话验证钩子
 */
export interface ISessionValidator {
  /**
   * 验证用户会话是否有效
   * @param userId 用户ID
   * @returns 验证结果
   */
  validateSession(userId: string): Promise<SessionValidationResult>;

  /**
   * 使会话失效(强制下线)
   * @param userId 用户ID
   */
  invalidateSession(userId: string): Promise<void>;

  /**
   * 更新最后活动时间
   * @param userId 用户ID
   */
  updateLastActivity(userId: string): Promise<void>;
}

/**
 * 响应错误代码常量
 * AC4: 定义响应 code 常量
 */
export const SessionErrorCode = {
  /**
   * 前端超时(30分钟无活动)
   */
  SESSION_EXPIRED: 'SESSION_EXPIRED',

  /**
   * 后端强制下线
   */
  SESSION_INVALIDATED: 'SESSION_INVALIDATED',

  /**
   * JWT Token 过期(8小时)
   */
  TOKEN_EXPIRED: 'TOKEN_EXPIRED',

  /**
   * Token 被管理员撤销
   */
  TOKEN_REVOKED: 'TOKEN_REVOKED',
} as const;

export type SessionErrorCodeType = typeof SessionErrorCode[keyof typeof SessionErrorCode];
