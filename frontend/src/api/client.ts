import { t } from '../i18n';
import { currentSocketId } from './socket';
import { getToken } from './storage';

export const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:5000').replace(/\/$/, '');

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

let unauthorizedHandler: (() => void) | null = null;

// بيتنده لما السيرفر يرد 401 (التوكن خلص أو غلط) -> نعمل Logout
export function setUnauthorizedHandler(fn: (() => void) | null): void {
  unauthorizedHandler = fn;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  /** false لصفحات login/register عشان ما نعملش Logout على 401 */
  auth?: boolean;
  timeoutMs?: number;
  signal?: AbortSignal;
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = true, timeoutMs = 20000, signal } = options;

  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = getToken();
  if (auth && token) headers.Authorization = `Bearer ${token}`;
  const socketId = currentSocketId();
  if (socketId) headers['X-Socket-Id'] = socketId;

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort('timeout'), timeoutMs);
  const onExternalAbort = () => controller.abort('cancelled');
  signal?.addEventListener('abort', onExternalAbort);

  try {
    let response: Response;
    try {
      response = await fetch(`${API_URL}${path}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
    } catch {
      if (controller.signal.reason === 'cancelled') throw new ApiError('Request cancelled', 0);
      if (controller.signal.reason === 'timeout') {
        throw new ApiError(t('The server took too long to respond. Try again.'), 0);
      }
      throw new ApiError(t("Can't reach the server at {url}. Make sure the backend is running.", { url: API_URL }), 0);
    }

    let data: unknown = null;
    const text = await response.text();
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = null;
      }
    }

    if (!response.ok) {
      const payload = (data ?? {}) as { message?: string; error?: string };
      const message = payload.message ?? payload.error ?? t('Request failed ({status})', { status: response.status });
      if (response.status === 401 && auth) unauthorizedHandler?.();
      throw new ApiError(t(message), response.status);
    }

    return data as T;
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener('abort', onExternalAbort);
  }
}
