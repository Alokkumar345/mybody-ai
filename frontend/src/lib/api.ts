export const API_BASE =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ||
  (import.meta.env.PROD ? 'https://mybody-ai2-tfmr.onrender.com/api' : 'http://localhost:8000/api');

const TOKEN_KEY = 'mybody_ai_token';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function formatErrorDetail(detail: unknown, status: number): string {
  if (typeof detail === 'string') return detail;

  if (Array.isArray(detail)) {
    const messages = detail.map((item) => {
      if (!item || typeof item !== 'object') return String(item);

      const error = item as { loc?: unknown; msg?: unknown };
      if (typeof error.msg !== 'string') return JSON.stringify(item);

      const location = Array.isArray(error.loc)
        ? error.loc.filter((part) => part !== 'body').join('.')
        : '';
      return location ? `${location}: ${error.msg}` : error.msg;
    });

    if (messages.length) return messages.join('\n');
  }

  if (detail && typeof detail === 'object') {
    const error = detail as { message?: unknown; msg?: unknown };
    if (typeof error.message === 'string') return error.message;
    if (typeof error.msg === 'string') return error.msg;
    return JSON.stringify(detail);
  }

  return `Request failed (${status})`;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 204) {
    return undefined as unknown as T;
  }

  let data: unknown = null;
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await res.json();
  } else {
    data = await res.text();
  }

  if (!res.ok) {
    const detail = data && typeof data === 'object' && 'detail' in data
      ? formatErrorDetail((data as { detail: unknown }).detail, res.status)
      : `Request failed (${res.status})`;
    throw new ApiError(detail, res.status);
  }

  return data as T;
}

export function photoAuthUrl(url: string): string {
  const token = getToken();
  const normalized = url.startsWith('/api/') && API_BASE !== '/api' ? `${API_BASE}${url.slice(4)}` : url;
  if (!token) return normalized;
  const sep = normalized.includes('?') ? '&' : '?';
  return `${normalized}${sep}token=${encodeURIComponent(token)}`;
}
