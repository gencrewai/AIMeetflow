import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { AuditLogResponse, PaginationResponse } from '@meetflow/shared-types';
import { api, type ApiError } from '../../lib/api';
import { queryKeys } from '../../lib/queryKeys';
import AdminLayout from './AdminLayout';

function AuditLogPage(): JSX.Element {
  const [page, setPage] = useState(1);
  const [actionFilter, setActionFilter] = useState('');

  const { data, isLoading } = useQuery<PaginationResponse<AuditLogResponse>, ApiError>({
    queryKey: queryKeys.admin.auditLogs(page, actionFilter || undefined),
    queryFn: () =>
      api.admin.listAuditLogs({
        page,
        limit: 30,
        action: actionFilter || undefined,
      }),
  });

  const totalPages = data ? Math.ceil(data.total / data.limit) : 0;

  return (
    <AdminLayout>
      <div className="flex-1 overflow-y-auto">
        <div className="px-6 py-8">
          <h1 className="mb-6 text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
            감사 로그
          </h1>

          {/* Filters */}
          <div className="mb-4 flex gap-2">
            <input
              type="text"
              value={actionFilter}
              onChange={e => { setActionFilter(e.target.value); setPage(1); }}
              placeholder="액션 필터 (예: login, create_meeting)"
              className="rounded-lg px-3 py-2 text-xs outline-none"
              style={{
                background: 'var(--input-bg)',
                border: '1px solid var(--input-border)',
                color: 'var(--text-primary)',
                width: '280px',
              }}
            />
          </div>

          {isLoading && (
            <div className="space-y-2">
              {[1, 2, 3, 4, 5].map(i => (
                <div key={i} className="h-10 animate-pulse rounded-lg" style={{ background: 'var(--main-surface)' }} />
              ))}
            </div>
          )}

          {data && data.items.length === 0 && (
            <div className="py-16 text-center">
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>감사 로그가 없습니다</p>
            </div>
          )}

          {data && data.items.length > 0 && (
            <div
              className="overflow-hidden rounded-xl"
              style={{ border: '1px solid var(--main-border)' }}
            >
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ background: 'var(--main-surface)' }}>
                    <th className="px-4 py-2.5 text-left text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>시각</th>
                    <th className="px-4 py-2.5 text-left text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>사용자</th>
                    <th className="px-4 py-2.5 text-left text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>액션</th>
                    <th className="px-4 py-2.5 text-left text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>리소스</th>
                    <th className="px-4 py-2.5 text-left text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>IP</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map(log => (
                    <tr
                      key={log.id}
                      className="transition-colors"
                      style={{ borderTop: '1px solid var(--main-border)' }}
                    >
                      <td className="px-4 py-2 text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                        {new Date(log.created_at).toLocaleString('ko-KR')}
                      </td>
                      <td className="px-4 py-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {log.user_email ?? log.user_id ?? '-'}
                      </td>
                      <td className="px-4 py-2">
                        <span
                          className="rounded px-1.5 py-0.5 text-xs font-medium"
                          style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}
                        >
                          {log.action}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {log.resource}
                        {log.resource_id && (
                          <span className="ml-1" style={{ color: 'var(--text-muted)' }}>
                            ({log.resource_id.slice(0, 8)})
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2 text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                        {log.ip_address ?? '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage(p => p - 1)}
                className="rounded-md px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-30"
                style={{ background: 'var(--main-surface)', color: 'var(--text-secondary)', border: '1px solid var(--main-border)' }}
              >
                이전
              </button>
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage(p => p + 1)}
                className="rounded-md px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-30"
                style={{ background: 'var(--main-surface)', color: 'var(--text-secondary)', border: '1px solid var(--main-border)' }}
              >
                다음
              </button>
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}

export default AuditLogPage;
