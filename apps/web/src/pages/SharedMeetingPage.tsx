import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import type { SharedMeetingResponse } from '@meetflow/shared-types';
import { api, ApiError } from '../lib/api';
import { queryKeys } from '../lib/queryKeys';

function formatMs(ms: number): string {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function SharedMeetingPage(): JSX.Element {
  const { token } = useParams<{ token: string }>();

  const { data, isLoading, error } = useQuery<SharedMeetingResponse, ApiError>({
    queryKey: queryKeys.shared(token!),
    queryFn: () => api.shares.getShared(token!),
    enabled: !!token,
  });

  if (isLoading) {
    return (
      <div
        className="flex min-h-screen items-center justify-center"
        style={{ background: 'var(--main-bg)' }}
      >
        <div className="flex items-center gap-2" style={{ color: 'var(--text-muted)' }}>
          <svg className="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" strokeOpacity="0.2" />
            <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <span className="text-sm">불러오는 중...</span>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div
        className="flex min-h-screen items-center justify-center"
        style={{ background: 'var(--main-bg)' }}
      >
        <div className="text-center">
          <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
            공유 링크를 찾을 수 없습니다
          </p>
          <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
            링크가 만료되었거나 취소되었을 수 있습니다
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ background: 'var(--main-bg)' }}>
      {/* Header */}
      <header
        className="px-6 py-4"
        style={{ borderBottom: '1px solid var(--main-border)' }}
      >
        <div className="mx-auto max-w-3xl">
          <div className="flex items-center gap-2">
            <div
              className="flex h-6 w-6 items-center justify-center rounded-lg text-[11px] font-bold text-white flex-shrink-0"
              style={{ background: 'var(--accent)' }}
            >
              M
            </div>
            <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              meetflow
            </span>
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
              / 공유된 미팅
            </span>
          </div>
          <h1 className="mt-3 text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
            {data.title}
          </h1>
          <div className="mt-1 flex items-center gap-2">
            <span
              className="rounded-full px-2 py-0.5 text-xs"
              style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}
            >
              {data.permission === 'view' ? '읽기 전용' : '댓글 가능'}
            </span>
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="mx-auto max-w-3xl px-6 py-6 space-y-6">
        {/* Summary */}
        {data.summary && (
          <section
            className="rounded-xl p-5"
            style={{ background: 'var(--main-surface)', border: '1px solid var(--main-border)' }}
          >
            <h2 className="mb-3 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              회의록
            </h2>
            <p className="mb-4 text-sm leading-relaxed" style={{ color: 'var(--text-primary)' }}>
              {data.summary.summary}
            </p>

            {data.summary.decisions.length > 0 && (
              <div className="mb-3">
                <p className="mb-1.5 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  결정사항
                </p>
                <ul className="space-y-1">
                  {data.summary.decisions.map((d, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm" style={{ color: 'var(--text-primary)' }}>
                      <span className="mt-1 flex-shrink-0 text-[10px]" style={{ color: 'var(--text-muted)' }}>
                        &bull;
                      </span>
                      <span>{d}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {data.summary.action_items.length > 0 && (
              <div>
                <p className="mb-1.5 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  액션아이템
                </p>
                <ul className="space-y-1">
                  {data.summary.action_items.map((item, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm" style={{ color: 'var(--text-primary)' }}>
                      <span className="mt-1 flex-shrink-0 text-[10px]" style={{ color: 'var(--text-muted)' }}>
                        &bull;
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {/* Transcript */}
        {data.transcript && (
          <section
            className="rounded-xl p-5"
            style={{ background: 'var(--main-surface)', border: '1px solid var(--main-border)' }}
          >
            <h2 className="mb-3 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              전사 내용
            </h2>
            <div className="space-y-2">
              {data.transcript.segments.map((seg, i) => (
                <div key={i} className="flex gap-3 text-sm">
                  <span className="flex-shrink-0 tabular-nums text-xs" style={{ color: 'var(--text-muted)', minWidth: '3rem' }}>
                    {formatMs(seg.start_ms)}
                  </span>
                  {seg.speaker_label && (
                    <span
                      className="flex-shrink-0 rounded-full px-2 py-0.5 text-xs font-medium"
                      style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}
                    >
                      {seg.speaker_label}
                    </span>
                  )}
                  <span style={{ color: 'var(--text-primary)' }}>{seg.text}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {!data.transcript && !data.summary && (
          <div className="py-12 text-center">
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              아직 전사나 회의록이 없습니다
            </p>
          </div>
        )}
      </main>
    </div>
  );
}

export default SharedMeetingPage;
