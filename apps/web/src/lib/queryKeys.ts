export const queryKeys = {
  meetings: {
    all: ['meetings'] as const,
    detail: (id: string) => ['meeting', id] as const,
    summary: (id: string) => ['meeting-summary', id] as const,
  },
  profile: ['profile'] as const,
  search: (...args: (string | number | undefined)[]) => ['search', ...args] as const,
  shared: (token: string) => ['shared', token] as const,
  admin: {
    users: (page?: number) => ['admin', 'users', page] as const,
    auditLogs: (page?: number, action?: string) => ['admin', 'audit-logs', page, action] as const,
    sttRealtime: ['admin', 'stt', 'realtime'] as const,
  },
} as const
