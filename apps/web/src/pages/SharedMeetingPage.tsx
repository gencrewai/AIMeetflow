import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import type { SharedMeetingResponse } from '@meetflow/shared-types';
import { api, ApiError } from '../lib/api';

// ─── helpers ────────────────────────────────────────────────────────────────
function formatMs(ms: number): string {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

// ─── main ───────────────────────────────────────────────────────────────────
function SharedMeetingPage(): JSX.Element {
  const { token } = useParams<{ token: string }>();

  const query = useQuery<SharedMeetingResponse, ApiError>({
    queryKey: ['shared-meeting', token],
    queryFn: () => api.shares.getShared(token!),
    enabled: !!token,
    retry: false,
  });

  if (query.isLoading) {
    return (
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        height: '100vh', background: 'var(--main-bg)', color: 'var(--text-muted)',
        fontFamily: "'Pretendard', 'Noto Sans KR', sans-serif",
      }}>
        불러오는 중...
      </div>
    );
  }

  if (query.isError || !query.data) {
    return (
      <div style={{
        display: 'flex', flexDirection: 'column' as const,
        alignItems: 'center', justifyContent: 'center',
        height: '100vh', background: 'var(--main-bg)',
        fontFamily: "'Pretendard', 'Noto Sans KR', sans-serif",
        gap: '12px',
      }}>
        <p style={{ fontSize: '18px', fontWeight: 600, color: 'var(--text-primary)' }}>
          공유 링크를 찾을 수 없습니다
        </p>
        <p style={{ fontSize: '14px', color: 'var(--text-muted)' }}>
          링크가 만료되었거나 철회되었을 수 있습니다.
        </p>
      </div>
    );
  }

  const { meeting, summary, transcript, permission } = query.data;
  interface SharedSegment {
    start_ms: number;
    end_ms: number;
    text: string;
    speaker_label: string | null;
  }
  interface SharedTranscript {
    version_id: string;
    segments: SharedSegment[];
  }
  const typedTranscript = transcript as SharedTranscript | null;
  const segments: SharedSegment[] = typedTranscript?.segments ?? [];
  const summaryData = summary as {
    summary?: string;
    decisions?: string[];
    action_items?: string[];
    keywords?: string[];
  } | null;

  const dateStr = new Date(meeting.created_at).toLocaleDateString('ko-KR', {
    year: 'numeric', month: 'long', day: 'numeric',
  });

  return (
    <div style={{
      minHeight: '100vh', background: 'var(--main-bg)',
      fontFamily: "'Pretendard', 'Noto Sans KR', sans-serif",
    }}>
      {/* Header */}
      <header style={{
        borderBottom: '1px solid var(--border-subtle, var(--main-border))',
        padding: '16px 32px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '16px', fontWeight: 600, color: 'var(--text-primary)' }}>
            meetflow
          </span>
          <span style={{
            padding: '2px 8px', borderRadius: '99px', fontSize: '10.5px',
            fontWeight: 500, background: 'var(--e2)', color: 'var(--text-muted)',
          }}>
            {permission === 'view' ? '보기 전용' : '댓글 허용'}
          </span>
        </div>
        <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
          공유된 회의록
        </span>
      </header>

      {/* Content */}
      <main style={{
        maxWidth: '800px', margin: '0 auto', padding: '32px 24px',
      }}>
        {/* Title & meta */}
        <h1 style={{
          fontSize: '24px', fontWeight: 600, color: 'var(--text-primary)',
          letterSpacing: '-0.04em', margin: '0 0 8px',
        }}>
          {meeting.title}
        </h1>
        <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '32px' }}>
          {dateStr}
        </p>

        {/* Summary section */}
        {summaryData && (
          <section style={{ marginBottom: '32px' }}>
            <h2 style={{
              fontSize: '11px', fontWeight: 600, letterSpacing: '0.06em',
              textTransform: 'uppercase' as const, color: 'var(--text-muted)',
              marginBottom: '12px',
            }}>
              요약
            </h2>
            {summaryData.summary && (
              <p style={{
                fontSize: '14px', lineHeight: 1.75, color: 'var(--text-secondary)',
                wordBreak: 'keep-all' as const, marginBottom: '16px',
              }}>
                {summaryData.summary}
              </p>
            )}

            {summaryData.decisions && summaryData.decisions.length > 0 && (
              <div style={{ marginBottom: '16px' }}>
                <p style={{
                  fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)',
                  marginBottom: '8px',
                }}>
                  결정사항
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap' as const, gap: '6px' }}>
                  {summaryData.decisions.map((d, i) => (
                    <span key={i} style={{
                      padding: '3px 9px', borderRadius: '6px', fontSize: '12px',
                      fontWeight: 500, background: 'var(--e2)', color: 'var(--text-secondary)',
                    }}>{d}</span>
                  ))}
                </div>
              </div>
            )}

            {summaryData.action_items && summaryData.action_items.length > 0 && (
              <div>
                <p style={{
                  fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)',
                  marginBottom: '8px',
                }}>
                  액션 아이템
                </p>
                <ul style={{
                  margin: 0, padding: '0 0 0 20px',
                  listStyle: 'disc',
                }}>
                  {summaryData.action_items.map((item, i) => (
                    <li key={i} style={{
                      fontSize: '13px', lineHeight: 1.6, color: 'var(--text-secondary)',
                      marginBottom: '4px',
                    }}>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {/* Transcript section */}
        {segments.length > 0 && (
          <section>
            <h2 style={{
              fontSize: '11px', fontWeight: 600, letterSpacing: '0.06em',
              textTransform: 'uppercase' as const, color: 'var(--text-muted)',
              marginBottom: '16px',
            }}>
              전사
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column' as const, gap: '16px' }}>
              {segments.map((seg, i) => (
                <div key={i} style={{ display: 'flex', gap: '12px' }}>
                  <div style={{ width: '48px', flexShrink: 0, paddingTop: '2px' }}>
                    <span style={{
                      fontSize: '11px', color: 'var(--text-muted)',
                      fontVariantNumeric: 'tabular-nums',
                    }}>
                      {formatMs(seg.start_ms)}
                    </span>
                  </div>
                  <div style={{ flex: 1 }}>
                    {seg.speaker_label && (
                      <p style={{
                        fontSize: '11px', fontWeight: 600,
                        color: 'var(--text-secondary)', marginBottom: '3px',
                        letterSpacing: '0.01em',
                      }}>
                        {seg.speaker_label}
                      </p>
                    )}
                    <p style={{
                      fontSize: '14px', lineHeight: 1.75,
                      color: 'var(--text-primary)',
                      wordBreak: 'keep-all' as const,
                      margin: 0,
                    }}>
                      {seg.text}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {!summaryData && segments.length === 0 && (
          <p style={{
            fontSize: '14px', color: 'var(--text-muted)',
            textAlign: 'center' as const, padding: '48px 0',
          }}>
            아직 내용이 없습니다.
          </p>
        )}
      </main>
    </div>
  );
}

export default SharedMeetingPage;
