import { useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { AdminRealtimeSttConfigResponse, UpdateRealtimeSttConfigRequest } from '@meetflow/shared-types'
import { api, type ApiError } from '../../lib/api'
import { queryKeys } from '../../lib/queryKeys'
import AdminLayout from './AdminLayout'

function FeatureFlagsPage(): JSX.Element {
  const queryClient = useQueryClient()
  const { data, isLoading, isError, error } = useQuery<AdminRealtimeSttConfigResponse, ApiError>({
    queryKey: queryKeys.admin.sttRealtime,
    queryFn: () => api.admin.getRealtimeSttConfig(),
  })

  const updateMutation = useMutation({
    mutationFn: (body: UpdateRealtimeSttConfigRequest) => api.admin.updateRealtimeSttConfig(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.sttRealtime })
    },
  })

  const selectedModel = useMemo(() => {
    if (!data) return '__loading__'
    return data.runtime_override_model ?? '__env_default__'
  }, [data])

  return (
    <AdminLayout>
      <div className="flex-1 overflow-y-auto">
        <div className="px-6 py-8">
          <h1 className="mb-6 text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
            STT Feature Flag
          </h1>

          {isLoading && (
            <div className="h-28 animate-pulse rounded-xl" style={{ background: 'var(--main-surface)' }} />
          )}

          {isError && (
            <div className="rounded-xl px-4 py-3 text-sm" style={{ background: 'var(--red-subtle)', color: 'var(--red)' }}>
              설정을 불러오지 못했습니다: {error instanceof Error ? error.message : 'unknown error'}
            </div>
          )}

          {data && (
            <section
              className="max-w-2xl rounded-xl p-5"
              style={{ border: '1px solid var(--main-border)', background: 'var(--main-surface)' }}
            >
              <div className="mb-4">
                <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  실시간 전사 모델
                </p>
                <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                  즉시 반영됩니다. 현재 열려 있는 WebSocket 세션은 다음 연결부터 새 모델을 사용합니다.
                </p>
              </div>

              <label className="mb-2 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                런타임 오버라이드
              </label>
              <select
                value={selectedModel}
                onChange={(e) => {
                  const next = e.target.value
                  if (next !== '__env_default__' && !data.allowed_models.includes(next as AdminRealtimeSttConfigResponse['effective_model'])) {
                    return
                  }
                  updateMutation.mutate({
                    model:
                      next === '__env_default__'
                        ? null
                        : (next as AdminRealtimeSttConfigResponse['effective_model']),
                  })
                }}
                disabled={updateMutation.isPending}
                className="model-select w-full rounded-lg px-3 py-2 text-sm outline-none"
                style={{
                  background: 'var(--input-bg)',
                  border: '1px solid var(--input-border)',
                  color: 'var(--text-primary)',
                }}
              >
                <option value="__env_default__">기본값 사용 ({data.env_default_model})</option>
                {data.allowed_models.map((model) => (
                  <option key={model} value={model}>
                    {model}
                  </option>
                ))}
              </select>

              <div className="mt-4 space-y-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                <p>effective: {data.effective_model}</p>
                <p>source: {data.source === 'runtime_override' ? 'runtime override' : 'env default'}</p>
                <p>env default: {data.env_default_model}</p>
              </div>

              {updateMutation.isPending && (
                <p className="mt-3 text-xs" style={{ color: 'var(--text-muted)' }}>
                  저장 중...
                </p>
              )}
            </section>
          )}
        </div>
      </div>
    </AdminLayout>
  )
}

export default FeatureFlagsPage
