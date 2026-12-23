import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AUTH_UNAUTHORIZED_EVENT, ROLE_PERMISSIONS } from '@/constants';
import { fetchCurrentUser, getStoredToken, loginRequest, logoutRequest, storeToken } from '@/services/auth';
import { isAbortError } from '@/services/http';
import type { CurrentUser, LoginPayload, Permission } from '@/types/auth';

interface AuthContextValue {
  user: CurrentUser | null;
  token: string | null;
  /** 首次进入页面、正在校验本地令牌是否有效 */
  initializing: boolean;
  loggingOut: boolean;
  login: (payload: LoginPayload) => Promise<CurrentUser>;
  logout: () => Promise<void>;
  can: (permission: Permission) => boolean;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [initializing, setInitializing] = useState<boolean>(() => Boolean(getStoredToken()));
  const [loggingOut, setLoggingOut] = useState(false);

  // 已登录用户进入页面时，用本地令牌向后端确认身份（同时刷新角色信息）
  useEffect(() => {
    if (!token) {
      setInitializing(false);
      return;
    }
    const controller = new AbortController();
    setInitializing(true);
    fetchCurrentUser(controller.signal)
      .then((profile) => {
        if (controller.signal.aborted) return;
        setUser(profile);
      })
      .catch((error) => {
        if (isAbortError(error) || controller.signal.aborted) return;
        storeToken(null);
        setToken(null);
        setUser(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) setInitializing(false);
      });
    return () => controller.abort();
  }, [token]);

  // 任意接口返回 401 时，统一清理登录态（路由守卫会跳转登录页）
  useEffect(() => {
    const handleUnauthorized = () => {
      storeToken(null);
      setToken(null);
      setUser(null);
      setInitializing(false);
    };
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
  }, []);

  const login = useCallback(async (payload: LoginPayload) => {
    const result = await loginRequest(payload);
    storeToken(result.token);
    setUser(result.user);
    setToken(result.token);
    setInitializing(false);
    return result.user;
  }, []);

  const logout = useCallback(async () => {
    setLoggingOut(true);
    try {
      await logoutRequest();
    } catch {
      // 令牌可能已过期，忽略服务端登出失败，继续清理本地登录态
    } finally {
      storeToken(null);
      setUser(null);
      setToken(null);
      setInitializing(false);
      setLoggingOut(false);
    }
  }, []);

  const can = useCallback(
    (permission: Permission) => (user ? (ROLE_PERMISSIONS[user.role] || []).includes(permission) : false),
    [user],
  );

  const value = useMemo<AuthContextValue>(
    () => ({ user, token, initializing, loggingOut, login, logout, can }),
    [user, token, initializing, loggingOut, login, logout, can],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth 必须在 AuthProvider 内使用');
  }
  return context;
}
