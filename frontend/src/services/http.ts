import { AUTH_TOKEN_KEY, AUTH_UNAUTHORIZED_EVENT } from '@/constants';
import type { ApiEnvelope } from '@/types/hr';

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

/** 去掉空字符串、undefined、null，拼装查询串 */
export function buildQuery(params: Record<string, string | number | undefined | null>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null) return;
    const text = String(value).trim();
    if (!text) return;
    search.set(key, text);
  });
  const query = search.toString();
  return query ? `?${query}` : '';
}

function readStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

/** 收到 401 时清理本地令牌并广播事件，由 AuthProvider 统一处理登录态 */
function handleUnauthorized(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(AUTH_TOKEN_KEY);
  } catch {
    // 忽略存储异常
  }
  window.dispatchEvent(new Event(AUTH_UNAUTHORIZED_EVENT));
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = readStoredToken();
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init?.headers || {}),
      },
    });
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error;
    throw new ApiError('无法连接后端服务，请确认 Spring Boot 服务已在 8099 端口启动', 0);
  }

  let payload: ApiEnvelope<T> | null = null;
  try {
    payload = (await response.json()) as ApiEnvelope<T>;
  } catch {
    payload = null;
  }

  if (response.status === 401) {
    handleUnauthorized();
  }

  if (!response.ok || !payload || payload.code !== 0) {
    const message = payload?.message || `请求失败（HTTP ${response.status}）`;
    throw new ApiError(message, response.status);
  }

  return payload.data;
}

export function isAbortError(error: unknown): boolean {
  return (error as Error)?.name === 'AbortError';
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return '操作失败，请稍后重试';
}
