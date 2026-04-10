import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AudioMime, MeetingLanguage, MeetingResponse, MeetingSummary } from '@meetflow/shared-types';
import { api, ApiError, getAccessToken, getApiBase, type TranscriptSegment } from '../lib/api';
import { useRealtimeTranscription } from '../hooks/useRealtimeTranscription';
import { AppLayout } from '../components/AppLayout';

// ─── types ───────────────────────────────────────────────────────────────────
type Phase =
  | 'idle'
  | 'recording'
  | 'uploading'
  | 'enqueued'
  | 'active'
  | 'progress'
  | 'completed'
  | 'failed';

const PHASE_LABEL: Record<Phase, string> = {
  idle: '대기',
  recording: '녹음 중',
  uploading: '업로드 중',
  enqueued: '처리 대기',
  active: '처리 중',
  progress: '전사 중',
  completed: '완료',
  failed: '실패',
};

const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  draft: { label: '초안', color: 'var(--text-muted)' },
  recording: { label: '녹음 중', color: '#60a5fa' },
  uploaded: { label: '업로드됨', color: 'var(--status-pending)' },
  processing: { label: '처리 중', color: '#60a5fa' },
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

function guessMime(file: File): AudioMime {
  const t = file.type;
  if (t === 'audio/webm') return 'audio/webm';
  if (t === 'audio/wav' || t === 'audio/x-wav') return 'audio/wav';
  if (t === 'audio/mpeg') return 'audio/mpeg';
  if (t === 'audio/mp3') return 'audio/mp3';
  if (t === 'audio/m4a' || t === 'audio/x-m4a') return 'audio/x-m4a';
  return 'audio/webm';
}

// ─── speaker badge ───────────────────────────────────────────────────────────
const SPEAKER_COLORS = ['#6366f1', '#f59e0b', '#10b981', '#ef4444', '#8b5cf6', '#06b6d4'] as const;

function speakerColor(label: string | null): string {
  if (!label) return 'var(--text-muted)';
  // derive index from label characters for stable colour assignment
  let n = 0;
  for (let i = 0; i < label.length; i++) n += label.charCodeAt(i);
  return SPEAKER_COLORS[n % SPEAKER_COLORS.length];
}

function SpeakerBadge({ label }: { label: string }): JSX.Element {
  const color = speakerColor(label);
  return (
    <span
      className="flex-shrink-0 rounded-full px-2 py-0.5 text-xs font-medium"
      style={{ background: `${color}22`, color, border: `1px solid ${color}44` }}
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
                background: 'rgba(245,158,11,0.08)',
                borderBottom: '1px solid rgba(245,158,11,0.2)',
                color: '#f59e0b',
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

function UploadIcon({ size = 20 }: { size?: number }): JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 16V8m0 0-3 3m3-3 3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M3 15a4 4 0 0 0 4 4h10a4 4 0 0 0 4-4v-1a7 7 0 0 0-7-7h0a7 7 0 0 0-7 7v1Z" stroke="currentColor" strokeWidth="1.5" />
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
            color: value === lang ? '#fff' : 'var(--text-muted)',
          }}
        >
          {lang === 'ko' ? '한국어' : 'English'}
        </button>
      ))}
    </div>
  );
}

// ─── progress section ─────────────────────────────────────────────────────────
const STEPS: Phase[] = ['uploading', 'enqueued', 'active', 'progress', 'completed'];

function ProgressSection({ phase, progress }: { phase: Phase; progress: number }): JSX.Element {
  const effectiveProgress = phase === 'completed' ? 100 : progress;
  const barColor =
    phase === 'completed' ? 'var(--status-done)' : phase === 'failed' ? 'var(--status-failed)' : 'var(--accent)';
  const stepIdx = STEPS.indexOf(phase);

  return (
    <section
      className="rounded-xl p-4"
      style={{ background: 'var(--main-surface)', border: '1px solid var(--main-border)' }}
    >
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
          {PHASE_LABEL[phase]}
        </span>
        <span className="text-xs tabular-nums" style={{ color: barColor }}>
          {phase === 'completed' ? '완료 ✓' : phase === 'failed' ? '실패 ✗' : `${effectiveProgress}%`}
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full" style={{ background: 'var(--main-surface-2)' }}>
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${effectiveProgress}%`, background: barColor }}
        />
      </div>
      <div className="mt-3 flex items-center gap-1">
        {STEPS.map((step, idx) => {
          const done = idx < stepIdx || phase === 'completed';
          const current = step === phase && phase !== 'completed';
          return (
            <div key={step} className="flex flex-1 items-center gap-1">
              <div
                className="flex-1 text-center text-[10px] leading-tight transition-colors"
                style={{
                  color: done ? 'var(--status-done)' : current ? 'var(--accent)' : 'var(--text-muted)',
                }}
              >
                {PHASE_LABEL[step]}
              </div>
              {idx < STEPS.length - 1 && (
                <div className="h-px w-2 flex-shrink-0" style={{ background: done ? 'var(--status-done)' : 'var(--main-border)' }} />
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

// ─── main page ────────────────────────────────────────────────────────────────
function MeetingDetailPage(): JSX.Element {
  const { id: meetingId } = useParams<{ id: string }>();
  const queryClient = useQueryClient();

  const [phase, setPhase] = useState<Phase>('idle');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [audioId, setAudioId] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [language, setLanguage] = useState<MeetingLanguage>('ko');
  const [transcript, setTranscript] = useState<TranscriptSegment[]>([]);

  // realtime transcription (replaces MediaRecorder-based recording)
  const rt = useRealtimeTranscription();

  const fileRef = useRef<HTMLInputElement | null>(null);

  const meetingQuery = useQuery<MeetingResponse, ApiError>({
    queryKey: ['meeting', meetingId],
    queryFn: () => api.meetings.get(meetingId!),
    enabled: !!meetingId,
  });

  const summaryQuery = useQuery({
    queryKey: ['meeting-summary', meetingId],
    queryFn: () => api.meetings.getSummary(meetingId!),
    enabled: !!meetingId && meetingQuery.data?.status === 'ready',
    refetchInterval: (query) => {
      return query.state.data?.data == null ? 5000 : false;
    },
  });

  // sync language from meeting data on first load
  useEffect(() => {
    if (meetingQuery.data) setLanguage(meetingQuery.data.language);
  }, [meetingQuery.data]);

  // update language on server when toggled
  const langMutation = useMutation({
    mutationFn: (lang: MeetingLanguage) => api.meetings.update(meetingId!, { language: lang }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['meeting', meetingId] }),
  });

  const handleLangChange = (lang: MeetingLanguage): void => {
    setLanguage(lang);
    langMutation.mutate(lang);
  };

  // SSE subscription
  useEffect(() => {
    if (!audioId) return;
    const token = getAccessToken();
    if (!token) { setError('인증 정보가 없습니다'); return; }
    const url = `${getApiBase()}/audio/${audioId}/sse?access_token=${encodeURIComponent(token)}`;
    const source = new EventSource(url);

    const handle = (phaseName: Phase) => (event: MessageEvent): void => {
      try {
        const data = JSON.parse(event.data) as { progress?: number };
        setPhase(phaseName);
        if (typeof data.progress === 'number') setProgress(data.progress);
      } catch { setPhase(phaseName); }
    };

    source.addEventListener('active', handle('active') as EventListener);
    source.addEventListener('progress', handle('progress') as EventListener);
    source.addEventListener('completed', ((event: MessageEvent): void => {
      handle('completed')(event);
      source.close();
      // Fetch transcript after completion
      void api.meetings.getTranscript(meetingId!).then((res) => {
        if (res?.segments) setTranscript(res.segments);
      });
    }) as EventListener);
    source.addEventListener('failed', ((event: MessageEvent): void => {
      handle('failed')(event); source.close();
    }) as EventListener);
    source.onerror = (): void => {
      if (source.readyState === EventSource.CLOSED) setError('SSE 연결이 종료되었습니다');
    };
    return () => source.close();
  }, [audioId]);

  // ── upload flow (file) ────────────────────────────────────────────────────
  const doUploadAndTranscribe = useCallback(
    async (blob: Blob, contentType: AudioMime): Promise<void> => {
      if (!meetingId) return;
      setError(null);
      setPhase('uploading');
      setProgress(0);
      try {
        // 1. request upload slot
        const presigned = await api.audio.requestUploadUrl({
          meeting_id: meetingId,
          content_type: contentType,
          size_bytes: blob.size,
        });
        // 2. proxy upload through API (CORS-safe)
        await api.audio.proxyUpload(presigned.audio_asset_id, blob, contentType);
        setPhase('enqueued');
        // 3. start transcription
        await api.audio.startTranscribe(presigned.audio_asset_id);
        setAudioId(presigned.audio_asset_id);
      } catch (err) {
        setPhase('failed');
        setError(err instanceof Error ? err.message : String(err));
      }
    },
    [meetingId],
  );

  const handleFileUpload = (): void => {
    const file = selectedFile ?? fileRef.current?.files?.[0];
    if (!file) return;
    void doUploadAndTranscribe(file, guessMime(file));
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>): void => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) {
      setSelectedFile(file);
      void doUploadAndTranscribe(file, guessMime(file));
    }
  };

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
    rt.stop();
  };

  const isProcessing = ['uploading', 'enqueued', 'active', 'progress'].includes(phase);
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
                    disabled={isProcessing || phase === 'completed'}
                    className="flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-medium transition-all disabled:opacity-40"
                    style={{ background: 'var(--accent)', color: '#fff' }}
                    onMouseEnter={(e) => { if (!isProcessing) (e.currentTarget as HTMLElement).style.background = 'var(--accent-hover)'; }}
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
                    style={{ background: 'var(--accent)', color: '#fff' }}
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
                    style={{ background: 'var(--status-failed)', color: '#fff' }}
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
                        background: sessionReady ? 'rgba(34,197,94,0.12)' : 'rgba(234,179,8,0.12)',
                        color: sessionReady ? '#16a34a' : '#a16207',
                      }}
                    >
                      {sessionReady ? '● 전사 활성' : '○ 세션 준비 중'}
                    </span>
                  </div>
                )}
              </div>
            </section>

            {/* Upload drop zone */}
            <section>
              <p className="mb-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                또는 파일로 업로드
              </p>
              <div
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                onClick={() => fileRef.current?.click()}
                className="flex cursor-pointer flex-col items-center gap-3 rounded-xl px-6 py-8 text-center transition-colors"
                style={{
                  background: dragOver ? 'var(--accent-subtle)' : 'var(--main-surface)',
                  border: `1.5px dashed ${dragOver ? 'var(--accent)' : 'var(--main-border)'}`,
                }}
              >
                <div
                  className="flex h-10 w-10 items-center justify-center rounded-xl transition-colors"
                  style={{
                    background: dragOver ? 'var(--accent)' : 'var(--main-surface-2)',
                    color: dragOver ? '#fff' : 'var(--accent)',
                  }}
                >
                  <UploadIcon size={18} />
                </div>
                <div>
                  <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                    {selectedFile ? selectedFile.name : '드래그하거나 클릭해 파일 선택'}
                  </p>
                  <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                    {selectedFile
                      ? `${(selectedFile.size / 1024 / 1024).toFixed(1)} MB`
                      : 'WebM · WAV · MP3 · M4A — 최대 500MB'}
                  </p>
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept="audio/*"
                  className="sr-only"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                />
              </div>
              <button
                type="button"
                onClick={handleFileUpload}
                disabled={isProcessing || (!selectedFile && !fileRef.current?.files?.[0])}
                className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-medium transition-all disabled:cursor-not-allowed disabled:opacity-40"
                style={{ background: 'var(--main-surface-2)', color: 'var(--text-secondary)', border: '1px solid var(--main-border)' }}
                onMouseEnter={(e) => { if (!isProcessing) (e.currentTarget as HTMLElement).style.background = 'var(--main-border)'; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = 'var(--main-surface-2)'; }}
              >
                {isProcessing ? (
                  <>
                    <svg className="animate-spin" width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" strokeOpacity="0.2" />
                      <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                    처리 중...
                  </>
                ) : (
                  <>
                    <UploadIcon size={14} />
                    업로드 & 전사 시작
                  </>
                )}
              </button>
            </section>

            {/* Progress */}
            {phase !== 'idle' && phase !== 'recording' && (
              <ProgressSection phase={phase} progress={progress} />
            )}

            {/* Error */}
            {error && (
              <div
                className="flex items-start gap-3 rounded-xl p-4"
                style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)' }}
              >
                <svg width="15" height="15" viewBox="0 0 16 16" fill="none" className="mt-0.5 flex-shrink-0" aria-hidden="true">
                  <circle cx="8" cy="8" r="7" stroke="#ef4444" strokeWidth="1.25" />
                  <path d="M8 5v3.5M8 11h.01" stroke="#ef4444" strokeWidth="1.25" strokeLinecap="round" />
                </svg>
                <p className="text-sm" style={{ color: '#ef4444' }}>{error}</p>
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
                      style={{ background: sessionReady ? '#22c55e' : '#eab308' }}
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
                style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)' }}
              >
                <svg width="15" height="15" viewBox="0 0 16 16" fill="none" className="mt-0.5 flex-shrink-0" aria-hidden="true">
                  <circle cx="8" cy="8" r="7" stroke="#ef4444" strokeWidth="1.25" />
                  <path d="M8 5v3.5M8 11h.01" stroke="#ef4444" strokeWidth="1.25" strokeLinecap="round" />
                </svg>
                <p className="text-sm" style={{ color: '#ef4444' }}>{rt.error}</p>
              </div>
            )}

            {/* Batch upload transcript (from file upload flow) */}
            {phase === 'completed' && transcript.length > 0 && (
              <section
                className="rounded-xl p-5"
                style={{ background: 'var(--main-surface)', border: '1px solid var(--main-border)' }}
              >
                <div className="mb-3 flex items-center gap-2">
                  <span className="text-sm font-medium" style={{ color: 'var(--status-done)' }}>
                    업로드 전사 완료 ✓
                  </span>
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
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

            {/* Meeting summary section */}
            {meeting?.status === 'ready' && (() => {
              const summaryData = summaryQuery.data?.data;
              if (summaryData) {
                return <SummarySection summary={summaryData} />;
              }
              if (summaryQuery.isLoading || summaryQuery.data?.data === null) {
                return (
                  <section
                    className="flex items-center gap-3 rounded-xl p-5"
                    style={{ background: 'var(--main-surface)', border: '1px solid var(--main-border)' }}
                  >
                    <svg className="animate-spin flex-shrink-0" width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" strokeOpacity="0.3" />
                      <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                    <span className="text-sm" style={{ color: 'var(--text-muted)' }}>
                      회의록 생성 중...
                    </span>
                  </section>
                );
              }
              return null;
            })()}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}

export default MeetingDetailPage;
