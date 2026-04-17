import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AdminUserResponse, PaginationResponse, UpdateUserRoleRequest } from '@meetflow/shared-types';
import { api, type ApiError } from '../../lib/api';
import { queryKeys } from '../../lib/queryKeys';
import AdminLayout from './AdminLayout';

function UsersPage(): JSX.Element {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery<PaginationResponse<AdminUserResponse>, ApiError>({
    queryKey: queryKeys.admin.users(page),
    queryFn: () => api.admin.listUsers({ page, limit: 20 }),
  });

  const roleMutation = useMutation({
    mutationFn: ({ userId, body }: { userId: string; body: UpdateUserRoleRequest }) =>
      api.admin.updateUserRole(userId, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.users() });
    },
  });

  const totalPages = data ? Math.ceil(data.total / data.limit) : 0;

  return (
    <AdminLayout>
      <div className="flex-1 overflow-y-auto">
        <div className="px-6 py-8">
          <h1 className="mb-6 text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
            사용자 관리
          </h1>

          {isLoading && (
            <div className="space-y-2">
              {[1, 2, 3].map(i => (
                <div key={i} className="h-12 animate-pulse rounded-lg" style={{ background: 'var(--main-surface)' }} />
              ))}
            </div>
          )}

          {data && data.items.length === 0 && (
            <div className="py-16 text-center">
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>사용자가 없습니다</p>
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
                    <th className="px-4 py-2.5 text-left text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>이름</th>
                    <th className="px-4 py-2.5 text-left text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>이메일</th>
                    <th className="px-4 py-2.5 text-left text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>역할</th>
                    <th className="px-4 py-2.5 text-left text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>미팅 수</th>
                    <th className="px-4 py-2.5 text-left text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>가입일</th>
                    <th className="px-4 py-2.5 text-left text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>작업</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map(user => (
                    <tr
                      key={user.id}
                      className="transition-colors"
                      style={{ borderTop: '1px solid var(--main-border)' }}
                    >
                      <td className="px-4 py-2.5" style={{ color: 'var(--text-primary)' }}>{user.name}</td>
                      <td className="px-4 py-2.5" style={{ color: 'var(--text-secondary)' }}>{user.email}</td>
                      <td className="px-4 py-2.5">
                        <span
                          className="rounded-full px-2 py-0.5 text-xs font-medium"
                          style={{
                            background: user.role === 'admin' ? 'rgba(245,158,11,0.12)' : 'var(--accent-subtle)',
                            color: user.role === 'admin' ? 'var(--status-pending)' : 'var(--accent)',
                          }}
                        >
                          {user.role === 'admin' ? '관리자' : '사용자'}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>{user.meeting_count}</td>
                      <td className="px-4 py-2.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                        {new Date(user.created_at).toLocaleDateString('ko-KR')}
                      </td>
                      <td className="px-4 py-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            roleMutation.mutate({
                              userId: user.id,
                              body: { role: user.role === 'admin' ? 'user' : 'admin' },
                            })
                          }
                          disabled={roleMutation.isPending}
                          className="rounded px-2 py-1 text-xs transition-colors disabled:opacity-50"
                          style={{
                            background: 'var(--main-surface-2)',
                            color: 'var(--text-secondary)',
                            border: '1px solid var(--main-border)',
                          }}
                        >
                          {user.role === 'admin' ? '사용자로 변경' : '관리자로 변경'}
                        </button>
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

export default UsersPage;
