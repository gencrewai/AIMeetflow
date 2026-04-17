import type {
  AdminUserResponse,
  AdminRealtimeSttConfigResponse,
  AuditLogQuery,
  AuditLogResponse,
  CreateMeetingRequest,
  CreateShareLinkRequest,
  EditSummaryRequest,
  EditTranscriptRequest,
  ListMeetingsQuery,
  LoginRequest,
  MeetingResponse,
  MeetingSummary,
  PaginationQuery,
  PaginationResponse,
  RequestUploadUrl,
  SearchRequest,
  SearchResponse,
  ShareLinkResponse,
  SharedMeetingResponse,
  SignupRequest,
  SpeakerResponse,
  TokenResponse,
  UpdateMeetingRequest,
  UpdateProfileRequest,
  UpdateRealtimeSttConfigRequest,
  UpdateUserRoleRequest,
  UploadUrlResponse,
  UserProfileResponse,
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

export function getAccessToken(): string | null {
  return accessToken;
}

export function getApiBase(): string {
  return API_BASE;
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
      payload && typeof payload === 'object' && 'message' in payload
        ? String((payload as { message: unknown }).message)
        : `Request failed with status ${response.status}`;
    const code =
      payload && typeof payload === 'object' && 'code' in payload
        ? String((payload as { code: unknown }).code)
        : 'http_error';
    throw new ApiError(response.status, code, message, payload);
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

export interface TranscriptSegment {
  id: string;
  start_ms: number;
  end_ms: number;
  text: string;
  speaker_id: string | null;
  speaker_label: string | null;
}

export interface TranscriptVersionEntry {
  version_id: string;
  created_at: string;
  segments: TranscriptSegment[];
}

export interface TranscriptResponse {
  versions: TranscriptVersionEntry[];
}

export interface SummaryResponse {
  data: MeetingSummary | null;
  status: 'ready' | 'pending';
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
    update: (id: string, body: UpdateMeetingRequest) =>
      request<MeetingResponse>(`meetings/${id}`, { method: 'PATCH', body }),
    remove: (id: string) =>
      request<void>(`meetings/${id}`, { method: 'DELETE' }),
    getTranscript: (id: string) =>
      request<TranscriptResponse | null>(`meetings/${id}/transcript`),
    getSummary: (id: string) =>
      request<SummaryResponse>(`meetings/${id}/summary`),
    requestSummary: (id: string) =>
      request<{ status: 'enqueued'; transcript_version_id: string; job_id: string }>(
        `meetings/${id}/summarize`,
        { method: 'POST' },
      ),
    editSummary: (id: string, body: EditSummaryRequest) =>
      request<MeetingSummary>(`meetings/${id}/summary`, { method: 'PATCH', body }),
    getSpeakers: (id: string) =>
      request<SpeakerResponse[]>(`meetings/${id}/speakers`),
    editTranscript: (id: string, body: EditTranscriptRequest) =>
      request<TranscriptResponse>(`meetings/${id}/transcript`, { method: 'PATCH', body }),
    saveRealtimeTranscript: (id: string, sentences: string[]) =>
      request<TranscriptResponse>(`meetings/${id}/realtime-transcript`, {
        method: 'POST',
        body: { sentences },
      }),
  },
  audio: {
    requestUploadUrl: (body: RequestUploadUrl) =>
      request<UploadUrlResponse>('audio/upload-url', { method: 'POST', body }),
    proxyUpload: (audioId: string, blob: Blob, contentType: string) =>
      proxyUploadToApi(`audio/${audioId}/upload`, blob, contentType),
    startTranscribe: (audioId: string) =>
      request<{ jobId: string }>(`audio/${audioId}/transcribe`, { method: 'POST' }),
  },
  users: {
    getProfile: () =>
      request<UserProfileResponse>('users/me'),
    updateProfile: (body: UpdateProfileRequest) =>
      request<UserProfileResponse>('users/me', { method: 'PATCH', body }),
  },
  shares: {
    create: (meetingId: string, body: CreateShareLinkRequest) =>
      request<ShareLinkResponse>(`meetings/${meetingId}/shares`, { method: 'POST', body }),
    list: (meetingId: string) =>
      request<ShareLinkResponse[]>(`meetings/${meetingId}/shares`),
    revoke: (linkId: string) =>
      request<void>(`shares/${linkId}`, { method: 'DELETE' }),
    getShared: (token: string) =>
      request<SharedMeetingResponse>(`shared/${token}`),
  },
  search: {
    query: (params: SearchRequest) =>
      request<SearchResponse>('search', {
        query: {
          q: params.q,
          type: params.type,
          from: params.from,
          to: params.to,
          page: params.page,
          limit: params.limit,
        },
      }),
  },
  admin: {
    listUsers: (query?: Partial<PaginationQuery>) =>
      request<PaginationResponse<AdminUserResponse>>('admin/users', {
        query: { page: query?.page, limit: query?.limit },
      }),
    updateUserRole: (userId: string, body: UpdateUserRoleRequest) =>
      request<AdminUserResponse>(`admin/users/${userId}/role`, { method: 'PATCH', body }),
    listAuditLogs: (query?: Partial<AuditLogQuery>) =>
      request<PaginationResponse<AuditLogResponse>>('admin/audit-logs', {
        query: {
          page: query?.page,
          limit: query?.limit,
          user_id: query?.user_id,
          action: query?.action,
          resource: query?.resource,
          from: query?.from,
          to: query?.to,
        },
      }),
    getRealtimeSttConfig: () =>
      request<AdminRealtimeSttConfigResponse>('admin/stt/realtime'),
    updateRealtimeSttConfig: (body: UpdateRealtimeSttConfigRequest) =>
      request<AdminRealtimeSttConfigResponse>('admin/stt/realtime', { method: 'PATCH', body }),
  },
};

/**
 * Direct PUT to a presigned storage URL. Uses bare fetch — no Authorization
 * header (the presigned URL is pre-authenticated) and no credentials.
 * NOTE: May fail in local dev due to MinIO CORS. Use proxyUploadToApi instead.
 */
export async function uploadToStorage(
  uploadUrl: string,
  file: Blob,
  contentType: string,
): Promise<void> {
  const response = await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': contentType },
    body: file,
  });
  if (!response.ok) {
    throw new Error(`storage upload failed: ${response.status}`);
  }
}

/**
 * Upload audio through the API server (CORS-safe proxy).
 * The API server streams the bytes to object storage server-side.
 */
async function proxyUploadToApi(
  path: string,
  blob: Blob,
  contentType: string,
): Promise<void> {
  const headers: Record<string, string> = { 'Content-Type': contentType };
  if (accessToken) headers['Authorization'] = `Bearer ${accessToken}`;
  const response = await fetch(buildUrl(path), {
    method: 'PUT',
    credentials: 'include',
    headers,
    body: blob,
  });
  if (!response.ok) {
    const text = await response.text().catch(() => '');
    let payload: unknown = null;
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = text;
      }
    }
    const message =
      payload && typeof payload === 'object' && 'message' in payload
        ? String((payload as { message: unknown }).message)
        : `upload failed (${response.status})`;
    const code =
      payload && typeof payload === 'object' && 'code' in payload
        ? String((payload as { code: unknown }).code)
        : 'http_error';
    throw new ApiError(response.status, code, message, payload);
  }
}
