// ---------------------------------------------------------------------------
// Cove API Client
//
// Centralised fetch wrapper that:
//   - Prepends the server base URL
//   - Uses credentials: 'include' for secure HttpOnly cookie sessions
//   - Injects X-CSRF-Token header on state-changing requests
//   - Normalises HTTP errors into thrown Error objects
//   - Provides typed helpers: api.get / api.post / api.patch / api.delete
// ---------------------------------------------------------------------------

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

const TOKEN_KEY = 'cove_token';

// ─── Token helpers ───────────────────────────────────────────────────────────
// Kept for backward compatibility and testing fixtures. The web app now
// authenticates via HttpOnly cookies so no sensitive tokens reside in localStorage.

export const token = {
  get(): string | null {
    try {
      return typeof localStorage === 'undefined' ? null : localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set(value: string): void {
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(TOKEN_KEY, value);
    } catch { /* noop */ }
  },
  clear(): void {
    try {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(TOKEN_KEY);
    } catch { /* noop */ }
  },
};

// ─── CSRF helper ─────────────────────────────────────────────────────────────

function getCsrfToken(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|;\s*)cove_csrf=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

// ─── Core fetch wrapper ───────────────────────────────────────────────────────

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
}

export interface ApiErrorResponse {
  error: string;
  code: string;
  message: string;
  issues?: { field: string; message: string }[];
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly issues?: ApiErrorResponse['issues'];

  constructor(status: number, payload: ApiErrorResponse) {
    super(payload.message ?? payload.error);
    this.name = 'ApiError';
    this.status = status;
    this.code = payload.code;
    this.issues = payload.issues;
  }
}

const sessionExpiredListeners = new Set<() => void>();

export function onSessionExpired(listener: () => void): () => void {
  sessionExpiredListeners.add(listener);
  return () => { sessionExpiredListeners.delete(listener); };
}

function notifySessionExpired() {
  sessionExpiredListeners.forEach((listener) => listener());
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, headers: extraHeaders, ...rest } = options;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(extraHeaders as Record<string, string>),
  };

  const jwt = token.get();
  if (jwt && !headers['Authorization']) {
    headers['Authorization'] = `Bearer ${jwt}`;
  }

  // Attach double-submit CSRF token on mutation requests when using cookie auth
  const method = (rest.method ?? 'GET').toUpperCase();
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method) && !headers['Authorization']) {
    const csrf = getCsrfToken();
    if (csrf && !headers['X-CSRF-Token']) {
      headers['X-CSRF-Token'] = csrf;
    }
  }

  const response = await fetch(`${BASE_URL}${path}`, {
    ...rest,
    credentials: 'include',
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    let payload: ApiErrorResponse;
    try {
      payload = await response.json();
    } catch {
      payload = {
        error: 'Request failed',
        code: 'REQUEST_FAILED',
        message: `HTTP ${response.status} ${response.statusText}`,
      };
    }
    const currentJwt = token.get();
    const tokenWasReplaced = Boolean(jwt && currentJwt && currentJwt !== jwt);
    if (!tokenWasReplaced && response.status === 401 && payload.code === 'TOKEN_EXPIRED') {
      notifySessionExpired();
    }
    throw new ApiError(response.status, payload);
  }

  // 204 No Content — return undefined cast to T
  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

// ─── Typed helpers ────────────────────────────────────────────────────────────

export const api = {
  get<T>(path: string, options?: Omit<RequestOptions, 'body'>): Promise<T> {
    return request<T>(path, { ...options, method: 'GET' });
  },

  post<T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'body'>): Promise<T> {
    return request<T>(path, { ...options, method: 'POST', body });
  },

  patch<T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'body'>): Promise<T> {
    return request<T>(path, { ...options, method: 'PATCH', body });
  },

  put<T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'body'>): Promise<T> {
    return request<T>(path, { ...options, method: 'PUT', body });
  },

  delete<T>(path: string, options?: Omit<RequestOptions, 'body'>): Promise<T> {
    return request<T>(path, { ...options, method: 'DELETE' });
  },
};
