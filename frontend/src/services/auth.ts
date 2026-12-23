import { AUTH_TOKEN_KEY } from '@/constants';
import type { CurrentUser, LoginPayload, LoginResult } from '@/types/auth';
import { request } from './http';

/** 读取本地保存的访问令牌 */
export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

/** 保存或清除访问令牌（传 null 表示清除） */
export function storeToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (token) {
      window.localStorage.setItem(AUTH_TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(AUTH_TOKEN_KEY);
    }
  } catch {
    // 隐身模式或存储受限时忽略，仅保留内存会话
  }
}

export function loginRequest(payload: LoginPayload): Promise<LoginResult> {
  return request<LoginResult>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function logoutRequest(): Promise<{ loggedOut: boolean }> {
  return request<{ loggedOut: boolean }>('/api/auth/logout', {
    method: 'POST',
  });
}

export function fetchCurrentUser(signal?: AbortSignal): Promise<CurrentUser> {
  return request<CurrentUser>('/api/auth/me', { signal });
}
