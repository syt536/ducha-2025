import { UserRole } from '@minyisuqiu/shared';
import { create } from 'zustand';

export interface AuthUser {
  userId: string;
  organizationId: string;
  role: UserRole;
}

interface AuthState {
  token: string | null;
  user: AuthUser | null;
  isHydrated: boolean;
  lastActivityAt: number | null;
  persistStrategy: 'local' | 'session' | null;
  setToken: (token: string, remember?: boolean) => void;
  setUser: (user: AuthUser) => void;
  logout: () => void;
  hydrate: () => void;
  updateLastActivity: () => void;
  extendSession: () => void;
  checkSessionValidity: () => boolean;
  handleUnauthorized: () => void;
}

const TOKEN_STORAGE_KEY = 'minyisuqiu:access-token';
const TOKEN_SESSION_STORAGE_KEY = 'minyisuqiu:session-token';
const LAST_ACTIVITY_STORAGE_KEY = 'minyisuqiu:last-activity';
const LAST_ACTIVITY_SESSION_STORAGE_KEY = 'minyisuqiu:session-last-activity';

// 会话超时时间: 30分钟 (毫秒)
const SESSION_TIMEOUT_MS = 30 * 60 * 1000;

export const useAuthStore = create<AuthState>((set, get) => ({
  token: null,
  user: null,
  isHydrated: false,
  lastActivityAt: null,
  persistStrategy: null,
  setToken: (token: string, remember = true) => {
    const now = Date.now();
    if (remember) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
      localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, now.toString());
      sessionStorage.removeItem(TOKEN_SESSION_STORAGE_KEY);
      sessionStorage.removeItem(LAST_ACTIVITY_SESSION_STORAGE_KEY);
      set({ token, persistStrategy: 'local', lastActivityAt: now });
    } else {
      sessionStorage.setItem(TOKEN_SESSION_STORAGE_KEY, token);
      sessionStorage.setItem(LAST_ACTIVITY_SESSION_STORAGE_KEY, now.toString());
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(LAST_ACTIVITY_STORAGE_KEY);
      set({ token, persistStrategy: 'session', lastActivityAt: now });
    }
  },
  setUser: (user: AuthUser) => set({ user }),
  logout: () => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(LAST_ACTIVITY_STORAGE_KEY);
    sessionStorage.removeItem(TOKEN_SESSION_STORAGE_KEY);
    sessionStorage.removeItem(LAST_ACTIVITY_SESSION_STORAGE_KEY);
    set({ token: null, user: null, lastActivityAt: null, persistStrategy: null });
  },
  hydrate: () => {
    const storedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
    const storedSessionToken = sessionStorage.getItem(TOKEN_SESSION_STORAGE_KEY);
    const storedActivity = storedToken
      ? localStorage.getItem(LAST_ACTIVITY_STORAGE_KEY)
      : sessionStorage.getItem(LAST_ACTIVITY_SESSION_STORAGE_KEY);

    if (storedToken) {
      set({
        token: storedToken,
        lastActivityAt: storedActivity ? Number(storedActivity) : null,
        persistStrategy: 'local',
        isHydrated: true,
      });
      return;
    }

    if (storedSessionToken) {
      set({
        token: storedSessionToken,
        lastActivityAt: storedActivity ? Number(storedActivity) : null,
        persistStrategy: 'session',
        isHydrated: true,
      });
      return;
    }

    set({
      token: null,
      lastActivityAt: null,
      persistStrategy: null,
      isHydrated: true,
    });
  },
  updateLastActivity: () => {
    const { token, persistStrategy } = get();
    if (!token || !persistStrategy) {
      return;
    }
    const now = Date.now();
    if (persistStrategy === 'local') {
      localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, now.toString());
    } else {
      sessionStorage.setItem(LAST_ACTIVITY_SESSION_STORAGE_KEY, now.toString());
    }
    set({ lastActivityAt: now });
  },
  /**
   * 延长会话 - 更新最后活动时间
   * AC5: 提供 extendSession() 方法,更新最后活动时间
   */
  extendSession: () => {
    const { token, persistStrategy } = get();
    if (!token || !persistStrategy) {
      return;
    }
    const now = Date.now();
    if (persistStrategy === 'local') {
      localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, now.toString());
    } else {
      sessionStorage.setItem(LAST_ACTIVITY_SESSION_STORAGE_KEY, now.toString());
    }
    set({ lastActivityAt: now });
  },
  /**
   * 检查会话有效性
   * AC5: 提供 checkSessionValidity() 方法,供路由守卫和定时器调用
   * AC1: 超过30分钟无活动 → 自动清除 Token 并跳转登录页
   * @returns true 会话有效, false 会话已超时
   */
  checkSessionValidity: () => {
    const { token, persistStrategy, lastActivityAt } = get();

    if (!token) {
      return false;
    }

    const readActivityFromStorage = () => {
      if (persistStrategy === 'local') {
        return localStorage.getItem(LAST_ACTIVITY_STORAGE_KEY);
      }
      if (persistStrategy === 'session') {
        return sessionStorage.getItem(LAST_ACTIVITY_SESSION_STORAGE_KEY);
      }
      return localStorage.getItem(LAST_ACTIVITY_STORAGE_KEY) ?? sessionStorage.getItem(LAST_ACTIVITY_SESSION_STORAGE_KEY);
    };

    const storedActivity = readActivityFromStorage();
    const activityTimestamp = storedActivity ? Number(storedActivity) : lastActivityAt;

    if (!activityTimestamp) {
      return false;
    }

    if (activityTimestamp !== lastActivityAt) {
      set({ lastActivityAt: activityTimestamp });
    }

    const now = Date.now();
    const elapsed = now - activityTimestamp;

    return elapsed < SESSION_TIMEOUT_MS;
  },
  handleUnauthorized: () => {
    get().logout();
  },
}));
