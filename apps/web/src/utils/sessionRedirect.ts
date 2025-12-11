const DEFAULT_EXPIRED_QUERY = '?expired=true';

/**
 * 构建登录重定向查询参数
 * - 会话过期或被强制下线时，将当前路径与查询串编码到 redirect
 * - 如果当前就在登录页，仅附加 expired 参数
 */
export const buildSessionRedirectQuery = (): string => {
  if (typeof window === 'undefined') {
    return DEFAULT_EXPIRED_QUERY;
  }

  const { pathname, search } = window.location;

  if (pathname === '/login') {
    return DEFAULT_EXPIRED_QUERY;
  }

  const searchPart = search || '';
  const target = `${pathname}${searchPart}`;

  return `${DEFAULT_EXPIRED_QUERY}&redirect=${encodeURIComponent(target)}`;
};
