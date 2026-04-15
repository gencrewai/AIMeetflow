import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { MeetingLanguage, MeetingResponse, MeetingSummary } from '@meetflow/shared-types';
import { api, ApiError, type TranscriptSegment } from '../lib/api';
import { useRealtimeTranscription } from '../hooks/useRealtimeTranscription';
import { AppLayout } from '../components/AppLayout';
import { InlineUpload } from '../components/InlineUpload';

// ─── types ───────────────────────────────────────────────────────────────────
const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  draft: { label: '초안', color: 'var(--text-muted)' },
  recording: { label: '녹음 중', color: 'var(--info)' },
  uploaded: { label: '업로드됨', color: 'var(--status-pending)' },
  processing: { label: '처리 중', color: 'var(--info)' },
  ready: { label: '완료', color: 'var(--status-done)' },
  failed: { label: '실패', color: 'var(--status-failed)' },
};

// ─── helpers ─────────────────────────────────────────────────────────────────
function formatDuration(ms: number): string {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function formatMs(ms: number): string {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

// ─── speaker badge ───────────────────────────────────────────────────────────
// Resolved at render time from CSS variables (--speaker-1..6 in index.css). Length and
// order must stay in sync with the token block — adding/removing reshuffles assignments.
const SPEAKER_COLORS = [
  'var(--speaker-1)',
  'var(--speaker-2)',
  'var(--speaker-3)',
  'var(--speaker-4)',
  'var(--speaker-5)',
  'var(--speaker-6)',
] as const;

function speakerColor(label: string | null): string {
  if (!label) return 'var(--text-muted)';
  // derive index from label characters for stable colour assignment
  let n = 0;
  for (let i = 0; i < label.length; i++) n += label.charCodeAt(i);
  return SPEAKER_COLORS[n % SPEAKER_COLORS.length];
}

function SpeakerBadge({ label }: { label: string }): JSX.Element {
  const color = speakerColor(label);
  // color-mix gives us the bg/border alpha tints over a CSS variable colour
  // (~13% / 27% match the prior `${hex}22` / `${hex}44` aesthetic).
  return (
    <span
      className="flex-shrink-0 rounded-full px-2 py-0.5 text-xs font-medium"
      style={{
        background: `color-mix(in srgb, ${color} 13%, transparent)`,
        color,
        border: `1px solid color-mix(in srgb, ${color} 27%, transparent)`,
      }}
    >
      {label}
    </span>
  );
}

// ─── meeting summary section ──────────────────────────────────────────────────
function SummarySection({ summary }: { summary: MeetingSummary }): JSX.Element {
  const [open, setOpen] = useState(true);

  return (
    <section
      className="rounded-xl"
      style={{ background: 'var(--main-surface)', border: '1px solid var(--main-border)' }}
    >
      {/* header */}
      <div
        className="flex cursor-pointer items-center justify-between px-5 py-3.5"
        onClick={() => setOpen((v) => !v)}
        role="button"
        aria-expanded={open}
      >
        <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
          회의록
        </span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="transition-transform"
          style={{ transform: open ? 'rotate(0deg)' : 'rotate(-90deg)', color: 'var(--text-muted)' }}
        >
          <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>

      {open && (
        <div style={{ borderTop: '1px solid var(--main-border)' }}>
          {/* outdated warning */}
          {summary.is_outdated && (
            <div
              className="flex items-center gap-2 px-5 py-2.5 text-xs"
              style={{
                background: 'var(--amber-subtle)',
                borderBottom: '1px solid color-mix(in srgb, var(--amber) 22%, transparent)',
                color: 'var(--amber)',
              }}
            >
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M8 1.5L14.5 13H1.5L8 1.5z" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round" />
                <path d="M8 6v3.5M8 11.5h.01" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
              </svg>
              전사가 수정되어 회의록이 최신이 아닐 수 있습니다
            </div>
          )}

          <div className="space-y-5 px-5 py-4">
            {/* summary */}
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                <span>📝</span> 요약
              </p>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                {summary.summary}
              </p>
            </div>

            {/* decisions */}
            {summary.decisions.length > 0 && (
              <div>
                <p className="mb-2 flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  <span>✅</span> 결정사항
                </p>
                <ul className="space-y-1">
                  {summary.decisions.map((d, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                      <span className="mt-1 flex-shrink-0 text-[10px]" style={{ color: 'var(--text-muted)' }}>•</span>
                      <span>{d}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* action items */}
            {summary.action_items.length > 0 && (
              <div>
                <p className="mb-2 flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  <span>🎯</span> 액션아이템
                </p>
                <ul className="space-y-1.5">
                  {summary.action_items.map((item, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                      <span
                        className="mt-0.5 flex-shrink-0 rounded border text-[10px] px-0.5"
                        style={{ borderColor: 'var(--main-border)', color: 'var(--text-muted)' }}
                      >
                        ☐
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

// ─── icons ───────────────────────────────────────────────────────────────────
function MicIcon({ size = 20 }: { size?: number }): JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="9" y="2" width="6" height="11" rx="3" stroke="currentColor" strokeWidth="1.5" />
      <path d="M5 10a7 7 0 0 0 14 0M12 19v3M8 22h8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function StopIcon(): JSX.Element {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="4" y="4" width="16" height="16" rx="3" fill="currentColor" />
    </svg>
  );
}

// ─── language toggle ──────────────────────────────────────────────────────────
function LangToggle({
  value,
  onChange,
}: {
  value: MeetingLanguage;
  onChange: (l: MeetingLanguage) => void;
}): JSX.Element {
  return (
    <div
      className="flex rounded-lg p-0.5 text-xs font-medium"
      style={{ background: 'var(--main-surface-2)', border: '1px solid var(--main-border)' }}
    >
      {(['ko', 'en'] as MeetingLanguage[]).map((lang) => (
        <button
          key={lang}
          type="button"
          onClick={() => onChange(lang)}
          className="rounded-md px-3 py-1 transition-colors"
          style={{
            background: value === lang ? 'var(--accent)' : 'transparent',
            color: value === lang ? 'var(--on-accent)' : 'var(--text-muted)',
          }}
        >
          {lang === 'ko' ? '한국어' : 'English'}
        </button>
      ))}
    </div>
  );
}

// ─── main page ────────────────────────────────────────────────────────────────
function MeetingDetailPage(): JSX.Element {
  const { id: meetingId } = useParams<{ id: string }>();
  const queryClient = useQueryClient();

  const [error, setError] = useState<string | null>(null);
  const [language, setLanguage] = useState<MeetingLanguage>('ko');
  const [transcript, setTranscript] = useState<TranscriptSegment[]>([]);

  // realtime transcription for in-page microphone recording. File uploads
  // happen through InlineUpload below — both attach to the same meetingId.
  const rt = useRealtimeTranscription();

  const meetingQuery = useQuery<MeetingResponse, ApiError>({
    queryKey: ['meeting', meetingId],
    queryFn: () => api.meetings.get(meetingId!),
    enabled: !!meetingId,
    // Poll every 3s until the meeting reaches 'ready' (backend transitions
    // status in AudioEventsService#handleCompleted). Stop polling once ready
    // to avoid wasted traffic.
    refetchInterval: (query) => (query.state.data?.status === 'ready' ? false : 3000),
  });

  // Summary is now manually triggered via `summarizeMutation` below (POST
  // /meetings/:id/summarize). We only poll the GET endpoint while a summary
  // request is in flight (summaryRequested=true AND no summary row yet);
  // otherwise just fetch once on mount.
  const [summaryRequested, setSummaryRequested] = useState(false);
  const summaryQuery = useQuery({
    queryKey: ['meeting-summary', meetingId],
    queryFn: () => api.meetings.getSummary(meetingId!),
    enabled: !!meetingId && (meetingQuery.data?.status === 'ready' || transcript.length > 0),
    refetchInterval: (query) =>
      summaryRequested && query.state.data?.data == null ? 3000 : false,
  });

  // Once a summary row appears after a manual request, stop the polling flag.
  useEffect(() => {
    if (summaryQuery.data?.data && summaryRequested) {
      setSummaryRequested(false);
    }
  }, [summaryQuery.data, summaryRequested]);

  const summarizeMutation = useMutation({
    mutationFn: () => api.meetings.requestSummary(meetingId!),
    onSuccess: () => {
      setSummaryRequested(true);
      void queryClient.invalidateQueries({ queryKey: ['meeting-summary', meetingId] });
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : String(err));
    },
  });

  // sync language from meeting data on first load
  useEffect(() => {
    if (meetingQuery.data) setLanguage(meetingQuery.data.language);
  }, [meetingQuery.data]);

  // Load persisted transcript on mount / when meeting becomes ready, so users
  // returning to a completed meeting see segments without manual refresh.
  useEffect(() => {
    if (!meetingId) return;
    if (meetingQuery.data?.status !== 'ready') return;
    void api.meetings.getTranscript(meetingId).then((res) => {
      if (res?.segments) setTranscript(res.segments);
    });
  }, [meetingId, meetingQuery.data?.status]);

  // update language on server when toggled
  const langMutation = useMutation({
    mutationFn: (lang: MeetingLanguage) => api.meetings.update(meetingId!, { language: lang }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['meeting', meetingId] }),
  });

  const handleLangChange = (lang: MeetingLanguage): void => {
    setLanguage(lang);
    langMutation.mutate(lang);
  };

  // Note: per-audio SSE progress subscription is not wired here yet. Upload
  // progress is shown inline by InlineUpload (per-file status). When a future
  // iteration adds an AudioAsset list to the page, SSE per asset can be
  // restored to surface transcribe progress beyond the upload step.

  // ── realtime recording flow ───────────────────────────────────────────────
  const startRecording = async (): Promise<void> => {
    if (!meetingId) return;
    try {
      await rt.start(meetingId);
    } catch (err) {
      setError(err instanceof Error ? err.message : '마이크 접근 권한이 필요합니다');
    }
  };

  const stopRecording = (): void => {
    // Snapshot sentences before rt.stop() tears down the session. The hook's
    // state update is async, but `rt.sentences` is the committed array at
    // this render — safe to read synchronously.
    const captured = rt.sentences.slice();
    rt.stop();
    if (meetingId && captured.length > 0) {
      // Fire-and-forget persist so the UI doesn't block on the POST. Errors
      // surface as a toast/error banner but do not throw (recording already
      // succeeded; persisting the text is a best-effort follow-up).
      void api.meetings
        .saveRealtimeTranscript(meetingId, captured)
        .then(() => {
          void queryClient.invalidateQueries({ queryKey: ['meeting', meetingId] });
          void queryClient.invalidateQueries({ queryKey: ['meeting-transcript', meetingId] });
        })
        .catch((err) => {
          setError(
            err instanceof Error
              ? `전사 저장 실패: ${err.message}`
              : '전사 저장에 실패했습니다'
          );
        });
    }
  };

  const recording = rt.recording;
  const recordingMs = rt.elapsedMs;
  const { connecting, sessionReady, volume } = rt;
  const meeting = meetingQuery.data;
  const statusCfg = meeting ? (STATUS_CONFIG[meeting.status] ?? { label: meeting.status, color: 'var(--text-muted)' }) : null;

  if (!meetingId) {
    return (
      <AppLayout>
        <div className="flex flex-1 items-center justify-center">
          <p style={{ color: 'var(--text-muted)' }}>미팅 ID가 없습니다</p>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Header */}
        <header
          className="flex flex-shrink-0 items-center gap-3 px-6 py-4"
          style={{ borderBottom: '1px solid var(--main-border)' }}
        >
          {meetingQuery.isLoading ? (
            <div className="h-5 w-48 animate-pulse rounded" style={{ background: 'var(--main-surface-2)' }} />
          ) : meeting ? (
            <>
              <h1 className="flex-1 truncate text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                {meeting.title}
              </h1>
              <div className="flex items-center gap-2">
                {statusCfg && (
                  <span
                    className="flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium"
                    style={{ background: 'var(--main-surface)', color: statusCfg.color }}
                  >
                    <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ background: statusCfg.color }} />
                    {statusCfg.label}
                  </span>
                )}
              </div>
            </>
          ) : meetingQuery.isError ? (
            <span className="text-sm" style={{ color: 'var(--status-failed)' }}>미팅을 불러오지 못했습니다</span>
          ) : null}
        </header>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-6">
          <div className="mx-auto max-w-2xl space-y-5">

            {/* Language + tab selector */}
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
                오디오 입력
              </h2>
              <LangToggle value={language} onChange={handleLangChange} />
            </div>

            {/* Record button */}
            <section
              className="rounded-xl p-5"
              style={{ background: 'var(--main-surface)', border: '1px solid var(--main-border)' }}
            >
              <p className="mb-4 text-xs" style={{ color: 'var(--text-muted)' }}>
                말하는 즉시 실시간으로 전사됩니다. 배경 소음은 자동으로 무시됩니다.
              </p>

              {/* Waveform bars — visible while recording */}
              {recording && (
                <div className="mb-4 flex items-end justify-center gap-0.5 h-10">
                  {Array.from({ length: 32 }, (_, i) => {
                    // Pseudo-random static multiplier per bar (0.3–1.0) for natural look
                    const mult = 0.3 + ((i * 7 + 3) % 10) / 14;
                    const h = Math.max(0.06, volume * mult);
                    return (
                      <div
                        key={i}
                        className="w-1 rounded-full"
                        style={{
                          height: `${Math.round(h * 100)}%`,
                          background: sessionReady ? 'var(--accent)' : 'var(--text-muted)',
                          transition: 'height 80ms ease-out',
                        }}
                      />
                    );
                  })}
                </div>
              )}

              <div className="flex items-center gap-4">
                {/* Start button */}
                {!recording && !connecting && (
                  <button
                    type="button"
                    onClick={() => { void startRecording(); }}
                    className="flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-medium transition-all disabled:opacity-40"
                    style={{ background: 'var(--accent)', color: 'var(--on-accent)' }}
                    onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = 'var(--accent-hover)'; }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = 'var(--accent)'; }}
                  >
                    <MicIcon size={16} />
                    녹음 시작
                  </button>
                )}

                {/* Connecting spinner */}
                {connecting && (
                  <button
                    type="button"
                    disabled
                    className="flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-medium opacity-70"
                    style={{ background: 'var(--accent)', color: 'var(--on-accent)' }}
                  >
                    <svg className="animate-spin" width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" strokeOpacity="0.3" />
                      <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                    연결 중...
                  </button>
                )}

                {/* Stop button */}
                {recording && (
                  <button
                    type="button"
                    onClick={stopRecording}
                    className="flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-medium transition-all"
                    style={{ background: 'var(--status-failed)', color: 'var(--on-accent)' }}
                  >
                    <StopIcon />
                    녹음 중지
                  </button>
                )}

                {/* Timer + session status */}
                {(recording || connecting) && (
                  <div className="flex items-center gap-3">
                    {recording && (
                      <span className="tabular-nums text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                        {formatDuration(recordingMs)}
                      </span>
                    )}
                    <span
                      className="rounded-full px-2.5 py-0.5 text-xs font-medium"
                      style={{
                        background: sessionReady ? 'var(--green-subtle)' : 'var(--amber-subtle)',
                        color: sessionReady ? 'var(--green)' : 'var(--amber)',
                      }}
                    >
                      {sessionReady ? '● 전사 활성' : '○ 세션 준비 중'}
                    </span>
                  </div>
                )}
              </div>
            </section>

            {/* Secondary input: file upload to the same Meeting.
                Recording (above) is the primary action; uploads here attach
                additional AudioAssets to this meetingId — never create a new
                Meeting. Disabled while a live recording is in progress to
                avoid concurrent transcribe pipelines on the same meeting. */}
            {!recording && !connecting && (
              <InlineUpload
                meetingId={meetingId}
                onFileFinished={() => {
                  void queryClient.invalidateQueries({ queryKey: ['meeting', meetingId] });
                }}
              />
            )}

            {/* Error */}
            {error && (
              <div
                className="flex items-start gap-3 rounded-xl p-4"
                style={{ background: 'var(--red-subtle)', border: '1px solid color-mix(in srgb, var(--red) 22%, transparent)' }}
              >
                <svg width="15" height="15" viewBox="0 0 16 16" fill="none" className="mt-0.5 flex-shrink-0" aria-hidden="true">
                  <circle cx="8" cy="8" r="7" stroke="var(--red)" strokeWidth="1.25" />
                  <path d="M8 5v3.5M8 11h.01" stroke="var(--red)" strokeWidth="1.25" strokeLinecap="round" />
                </svg>
                <p className="text-sm" style={{ color: 'var(--red)' }}>{error}</p>
              </div>
            )}

            {/* Realtime transcript (live during recording) */}
            {(recording || connecting || rt.sentences.length > 0 || rt.partial) && (
              <section
                className="rounded-xl p-5"
                style={{ background: 'var(--main-surface)', border: '1px solid var(--main-border)' }}
              >
                <div className="mb-3 flex items-center gap-2">
                  {(recording || connecting) && (
                    <span
                      className="h-2 w-2 rounded-full animate-pulse"
                      style={{ background: sessionReady ? 'var(--green)' : 'var(--amber)' }}
                    />
                  )}
                  <span className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                    {connecting && !recording ? '서버 연결 중...' :
                      recording && !sessionReady ? 'OpenAI 세션 준비 중 (최초 ~3초 소요)...' :
                      recording && sessionReady ? '실시간 전사 중 — 말씀해 보세요' :
                      '전사 완료 ✓'}
                  </span>
                </div>
                <div className="space-y-1 max-h-96 overflow-y-auto pr-1">
                  {rt.sentences.map((sentence, idx) => (
                    <p key={idx} className="text-sm leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                      {sentence}
                    </p>
                  ))}
                  {rt.partial && (
                    <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                      {rt.partial}
                    </p>
                  )}
                </div>
              </section>
            )}

            {/* Realtime error */}
            {rt.error && (
              <div
                className="flex items-start gap-3 rounded-xl p-4"
                style={{ background: 'var(--red-subtle)', border: '1px solid color-mix(in srgb, var(--red) 22%, transparent)' }}
              >
                <svg width="15" height="15" viewBox="0 0 16 16" fill="none" className="mt-0.5 flex-shrink-0" aria-hidden="true">
                  <circle cx="8" cy="8" r="7" stroke="var(--red)" strokeWidth="1.25" />
                  <path d="M8 5v3.5M8 11h.01" stroke="var(--red)" strokeWidth="1.25" strokeLinecap="round" />
                </svg>
                <p className="text-sm" style={{ color: 'var(--red)' }}>{rt.error}</p>
              </div>
            )}

            {/* Persisted transcript (from completed transcribe job) */}
            {transcript.length > 0 && (
              <section
                className="rounded-xl p-5"
                style={{ background: 'var(--e1)', boxShadow: 'var(--shadow-card)' }}
              >
                <div className="mb-3 flex items-center gap-2">
                  <span className="text-sm font-medium" style={{ color: 'var(--green)' }}>
                    전사 완료
                  </span>
                  <span className="text-xs" style={{ color: 'var(--text-lo)' }}>
                    {`${transcript.length}개 세그먼트`}
                  </span>
                </div>
                <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                  {transcript.map((seg, idx) => {
                    const prevSeg = idx > 0 ? transcript[idx - 1] : null;
                    const showBadge =
                      !!seg.speaker_label &&
                      seg.speaker_label !== prevSeg?.speaker_label;
                    return (
                      <div key={idx} className="flex gap-3">
                        <span
                          className="flex-shrink-0 text-[10px] tabular-nums pt-0.5"
                          style={{ color: 'var(--text-muted)', minWidth: '44px' }}
                        >
                          {formatMs(seg.start_ms)}
                        </span>
                        <div className="flex flex-1 flex-col gap-1">
                          {showBadge && <SpeakerBadge label={seg.speaker_label!} />}
                          <p className="text-sm leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                            {seg.text}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Meeting summary section — summary is now MANUALLY triggered
                via the button below (POST /meetings/:id/summarize). Auto
                generation after transcribe was removed so the user can
                review the transcript(s) first, especially in multi-file
                meetings where each audio file produces its own transcript
                but a single shared summary is generated on demand. */}
            {(meeting?.status === 'ready' || transcript.length > 0) && (() => {
              const summaryData = summaryQuery.data?.data;
              const isGenerating = summaryRequested && summaryData == null;

              if (summaryData) {
                return <SummarySection summary={summaryData} />;
              }

              if (isGenerating || summarizeMutation.isPending) {
                return (
                  <section
                    className="flex items-center gap-3 rounded-xl p-5"
                    style={{ background: 'var(--e1)', boxShadow: 'var(--shadow-card)' }}
                  >
                    <svg className="animate-spin flex-shrink-0" width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" strokeOpacity="0.3" />
                      <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                    <span className="text-sm" style={{ color: 'var(--text-mid)' }}>
                      회의록 생성 중...
                    </span>
                  </section>
                );
              }

              // No summary yet — show manual trigger button. Disabled
              // until at least one transcript segment exists.
              const canRequest = transcript.length > 0;
              return (
                <section
                  className="rounded-xl p-5"
                  style={{ background: 'var(--e1)', boxShadow: 'var(--shadow-card)' }}
                >
                  <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-lo)' }}>
                    회의록
                  </p>
                  <p className="mt-2 text-sm" style={{ color: 'var(--text-mid)' }}>
                    전사가 완료되었습니다. 버튼을 누르면 회의록(요약 · 결정사항 · 액션아이템)이 작성됩니다.
                  </p>
                  <button
                    type="button"
                    onClick={() => summarizeMutation.mutate()}
                    disabled={!canRequest || summarizeMutation.isPending}
                    className="mt-4 inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                    style={{
                      background: 'var(--accent)',
                      color: 'var(--on-accent)',
                      boxShadow: '0 2px 12px var(--accent-glow)',
                    }}
                  >
                    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <path d="M3 4h10M3 8h10M3 12h6" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
                    </svg>
                    회의록 작성
                  </button>
                  {!canRequest && (
                    <p className="mt-2 text-xs" style={{ color: 'var(--text-lo)' }}>
                      전사된 내용이 아직 없습니다.
                    </p>
                  )}
                </section>
              );
            })()}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}

export default MeetingDetailPage;
