import { message } from 'antd';
import { AxiosError } from 'axios';

/**
 * HTTP 状态码错误消息映射
 */
const HTTP_ERROR_MESSAGES: Record<number, string> = {
  400: '请求参数错误,请检查输入',
  401: '未授权,请重新登录',
  403: '权限不足,无法访问该资源',
  404: '请求的资源不存在',
  408: '请求超时,请稍后重试',
  429: '请求过于频繁,请稍后再试',
  500: '服务器内部错误,请联系管理员',
  502: '网关错误,请稍后重试',
  503: '服务暂时不可用,系统维护中',
  504: '网关超时,请稍后重试',
};

/**
 * 统一 HTTP 错误处理
 * 根据状态码显示友好的错误提示
 *
 * @param error - Axios 错误对象
 * @param customMessages - 自定义错误消息映射 (可选)
 */
export function handleHttpError(
  error: unknown,
  customMessages?: Partial<Record<number, string>>,
): void {
  if (!error) {
    return;
  }

  const axiosError = error as AxiosError;
  const status = axiosError.response?.status;

  if (!status) {
    // 网络错误或无响应
    message.error('网络连接失败,请检查网络设置');
    return;
  }

  // 优先使用自定义消息
  const errorMessage =
    customMessages?.[status] ?? HTTP_ERROR_MESSAGES[status] ?? '��求失败,请稍后重试';

  message.error(errorMessage);
}

/**
 * 从错误对象中提取错误消息
 * 用于 API 返回的业务错误
 *
 * @param error - 错误对象
 * @returns 错误消息字符串
 */
export function extractErrorMessage(error: unknown): string {
  if (!error) {
    return '未知错误';
  }

  const axiosError = error as AxiosError<{
    error?: { message?: string };
    message?: string;
  }>;

  // 优先级: error.message > message > HTTP 状态码消息
  const apiMessage =
    axiosError.response?.data?.error?.message ??
    axiosError.response?.data?.message;

  if (apiMessage) {
    return apiMessage;
  }

  const status = axiosError.response?.status;
  if (status && HTTP_ERROR_MESSAGES[status]) {
    return HTTP_ERROR_MESSAGES[status];
  }

  return axiosError.message ?? '请求失败';
}

/**
 * 判断是否为网络错误
 */
export function isNetworkError(error: unknown): boolean {
  const axiosError = error as AxiosError;
  return !axiosError.response && axiosError.code === 'ERR_NETWORK';
}

/**
 * 判断是否为超时错误
 */
export function isTimeoutError(error: unknown): boolean {
  const axiosError = error as AxiosError;
  return axiosError.code === 'ECONNABORTED' || axiosError.response?.status === 408;
}

/**
 * 判断是否为权限错误
 */
export function isAuthError(error: unknown): boolean {
  const axiosError = error as AxiosError;
  const status = axiosError.response?.status;
  return status === 401 || status === 403;
}
