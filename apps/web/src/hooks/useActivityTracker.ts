import { useCallback, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { message } from 'antd';
import { useAuthStore } from '../stores/auth.store';
import { buildSessionRedirectQuery } from '../utils/sessionRedirect';

const ACTIVITY_THROTTLE_MS = 30_000;
const CHECK_INTERVAL_MS = 60_000;

/**
 * 活动超时检测 Hook
 *
 * 功能:
 * - 监听用户活动事件 (click, scroll, keydown, mousemove)
 * - 每30秒防抖更新一次活动时间
 * - 每分钟检查一次是否超时 (30分钟无活动)
 * - 超时后自动退出并跳转登录页
 *
 * @param enabled - 是否启用活动监听 (登录页不启用)
 */
export const useActivityTracker = (enabled: boolean = true) => {
  const navigate = useNavigate();
  const { token, lastActivityAt, checkSessionValidity, extendSession, logout } = useAuthStore();

  // 记录上次刷新会话的时间戳,用于事件节流
  const lastExtendRef = useRef<number>(lastActivityAt ?? Date.now());
  // 定时检查计时器
  const checkTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  /**
   * 处理用户活动事件 (节流更新)
   * 每30秒最多更新一次 lastActivityAt
   */
  const handleActivity = useCallback(() => {
    if (!enabled || !token) return;

    const now = Date.now();
    if (now - lastExtendRef.current < ACTIVITY_THROTTLE_MS) {
      return;
    }

    extendSession();
    lastExtendRef.current = now;
  }, [enabled, token, extendSession]);

  /**
   * 检查会话是否超时
   * 每分钟执行一次
   */
  const checkTimeout = useCallback(() => {
    if (!enabled || !token) return;

    const isValid = checkSessionValidity();

    if (!isValid) {
      // 会话已超时,清理定时器
      if (checkTimerRef.current) {
        clearInterval(checkTimerRef.current);
        checkTimerRef.current = null;
      }

      // 退出登录
      logout();

      // 显示提示消息
      message.warning('会话已过期,请重新登录');

      // 跳转登录页,附带 expired 和 redirect 参数
      navigate(`/login${buildSessionRedirectQuery()}`, { replace: true });
    }
  }, [enabled, token, checkSessionValidity, logout, navigate]);

  /**
   * 页面加载时检查是否已超时
   */
  useEffect(() => {
    if (!enabled || !token) return;

    // 页面加载时立即检查
    const isValid = checkSessionValidity();
    if (!isValid) {
      logout();
      message.warning('会话已过期,请重新登录');
      navigate(`/login${buildSessionRedirectQuery()}`, { replace: true });
      return;
    }

    // 注册活动事件监听器
    const events = ['click', 'scroll', 'keydown', 'mousemove'];
    events.forEach((event) => {
      window.addEventListener(event, handleActivity, { passive: true });
    });

    // 设置定时检查 (每分钟检查一次)
    checkTimerRef.current = setInterval(checkTimeout, CHECK_INTERVAL_MS); // 60秒

    // 清理函数
    return () => {
      events.forEach((event) => {
        window.removeEventListener(event, handleActivity);
      });

      if (checkTimerRef.current) {
        clearInterval(checkTimerRef.current);
        checkTimerRef.current = null;
      }
    };
  }, [enabled, token, checkSessionValidity, logout, navigate, handleActivity, checkTimeout]);

  /**
   * 同步 lastActivityAt 变化,保证节流时间基准正确
   */
  useEffect(() => {
    if (lastActivityAt) {
      lastExtendRef.current = lastActivityAt;
    }
  }, [lastActivityAt]);
};
