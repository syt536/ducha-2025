/**
 * 审计上下文
 * 统一的审计日志上下文接口,消除数据泥团 (Data Clump)
 *
 * 在多处重复出现的 ipAddress 和 userAgent 参数现在统一为此接口
 */
export interface AuditContext {
  /** 客户端 IP 地址 */
  ipAddress?: string;

  /** 浏览器用户代理字符串 */
  userAgent?: string;
}

/**
 * 扩展审计上下文 (包含可选的额外信息)
 */
export interface ExtendedAuditContext extends AuditContext {
  /** 设备类型 (desktop, mobile, tablet) */
  deviceType?: 'desktop' | 'mobile' | 'tablet';

  /** 操作系统 */
  os?: string;

  /** 浏览器名称和版本 */
  browser?: string;
}
