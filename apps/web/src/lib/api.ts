import type {
  CreateMeetingRequest,
  ListMeetingsQuery,
  LoginRequest,
  MeetingResponse,
  SignupRequest,
  TokenResponse,
  UserResponse,
} from '@meetflow/shared-types';

// ---------------------------------------------------------------------------
// In-memory token storage (XSS-resistant — never touches localStorage).
// AuthContext is responsible for setting these via setAccessToken /
// setUnauthorizedHandler. The api module owns no React state of its own.
// ---------------------------------------------------------------------------
let accessToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:4030';

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | undefined>;
  // Internal flag — set to true on the retried request after a refresh so we
  // don't loop indefinitely on 401.
  skipRefreshOn401?: boolean;
}

function buildUrl(path: string, query?: RequestOptions['query']): string {
  const cleanPath = path.replace(/^\/+/, '');
  const url = new URL(`${API_BASE}/${cleanPath}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`;
  }

  const response = await fetch(buildUrl(path, opts.query), {
    method: opts.method ?? 'GET',
    credentials: 'include',
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });

  if (response.status === 401 && !opts.skipRefreshOn401) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      return request<T>(path, { ...opts, skipRefreshOn401: true });
    }
    onUnauthorized?.();
    throw new ApiError(401, 'unauthorized', 'Unauthorized');
  }

  if (response.status === 204) {
    return undefined as T;
  }

  let payload: unknown = undefined;
  const text = await response.text();
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = text;
    }
  }

  if (!response.ok) {
    const message =
      (payload && typeof payload === 'object' && 'message' in payload
        ? String((payload as { message: unknown }).message)
        : `Request failed with status ${response.status}`);
    throw new ApiError(response.status, 'http_error', message, payload);
  }

  return payload as T;
}

// ---------------------------------------------------------------------------
// Refresh-on-401 singleton — multiple in-flight requests share the same
// /auth/refresh promise so we never fire two refreshes in parallel.
// ---------------------------------------------------------------------------
let refreshInFlight: Promise<boolean> | null = null;

async function tryRefresh(): Promise<boolean> {
  if (refreshInFlight) {
    return refreshInFlight;
  }
  refreshInFlight = (async () => {
    try {
      const response = await fetch(buildUrl('auth/refresh'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
      if (!response.ok) {
        accessToken = null;
        return false;
      }
      const json = (await response.json()) as { tokens: TokenResponse };
      accessToken = json.tokens.access_token;
      return true;
    } catch {
      accessToken = null;
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

interface SignupResponseBody {
  user: UserResponse;
}

interface LoginResponseBody {
  tokens: TokenResponse;
  user: UserResponse;
}

interface LogoutResponseBody {
  ok: true;
}

export const api = {
  auth: {
    signup: (body: SignupRequest) =>
      request<SignupResponseBody>('auth/signup', { method: 'POST', body }),
    login: (body: LoginRequest) =>
      request<LoginResponseBody>('auth/login', { method: 'POST', body }),
    refresh: () => tryRefresh(),
    logout: () => request<LogoutResponseBody>('auth/logout', { method: 'POST' }),
  },
  meetings: {
    list: (query?: Partial<ListMeetingsQuery>) =>
      request<MeetingResponse[]>('meetings', {
        method: 'GET',
        query: {
          page: query?.page,
          limit: query?.limit,
          status: query?.status,
          q: query?.q,
        },
      }),
    get: (id: string) => request<MeetingResponse>(`meetings/${id}`),
    create: (body: CreateMeetingRequest) =>
      request<MeetingResponse>('meetings', { method: 'POST', body }),
    remove: (id: string) =>
      request<void>(`meetings/${id}`, { method: 'DELETE' }),
  },
};
