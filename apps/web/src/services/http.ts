import axios from 'axios';
import { message } from 'antd';
import { useAuthStore } from '../stores/auth.store';
import { buildSessionRedirectQuery } from '../utils/sessionRedirect';
import { handleHttpError, isAuthError } from '../utils/httpErrorHandler';

const baseURL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api';

export const apiClient = axios.create({
  baseURL,
  timeout: 15000,
});

apiClient.interceptors.request.use((config) => {
  const { token, updateLastActivity } = useAuthStore.getState();
  if (token) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Bearer ${token}`;
    updateLastActivity();
  }
  return config;
});

/**
 * 响应拦截器
 * AC3: 成功响应时更新最后活动时间,处理错误状态码
 */
apiClient.interceptors.response.use(
  (response) => {
    // AC3: 成功响应时调用 extendSession()
    const { token } = useAuthStore.getState();
    if (token) {
      useAuthStore.getState().extendSession();
    }
    return response;
  },
  (error) => {
    const status = error.response?.status;

    // AC3: 处理 401 状态码 → 清除 Token → 跳转登录页
    if (status === 401) {
      const { logout } = useAuthStore.getState();

      // 区分 Token 过期和强制下线场景
      const errorCode =
        error.response?.data?.error?.code ?? error.response?.data?.code;
      const isSessionInvalidated = errorCode === 'SESSION_INVALIDATED';
      const isTokenRevoked = errorCode === 'TOKEN_REVOKED';

      if (isTokenRevoked || isSessionInvalidated) {
        message.error('您已被管理员强制下线,请重新登录');
      }

      // 清除 Token
      logout();

      // 跳转登录页,附带 redirect 参数
      const redirectParam = buildSessionRedirectQuery();
      const sessionParam =
        isTokenRevoked || isSessionInvalidated ? '&reason=invalidated' : '';

      window.location.href = `/login${redirectParam}${sessionParam}`;
      return Promise.reject(error);
    }

    // 处理其他 HTTP 错误 (403, 500, 502, 503 等)
    if (!isAuthError(error)) {
      handleHttpError(error);
    }

    return Promise.reject(error);
  },
);
