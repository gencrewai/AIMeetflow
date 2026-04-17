import { useCallback, useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import DOMPurify from 'dompurify'
import type { MeetingLanguage, MeetingResponse, MeetingSummary } from '@meetflow/shared-types'
import { api, ApiError, type TranscriptSegment, type TranscriptVersionEntry } from '../lib/api'
import { useRealtimeTranscription } from '../hooks/useRealtimeTranscription'
import { AppLayout } from '../components/AppLayout'
import { InlineUpload } from '../components/InlineUpload'
import { queryKeys } from '../lib/queryKeys'

// ─── status → state-pill mapping ─────────────────────────────────────────────
// Prototype pills: state-draft / state-active / state-ready / state-fail
const PILL_CONFIG: Record<string, { klass: string; label: string; dot: string }> = {
  draft: { klass: 'state-draft', label: '초안', dot: 'var(--text-lo)' },
  recording: { klass: 'state-active', label: '녹음 중', dot: 'var(--accent)' },
  uploaded: { klass: 'state-active', label: '처리 중', dot: 'var(--accent)' },
  processing: { klass: 'state-active', label: '처리 중', dot: 'var(--accent)' },
  ready: { klass: 'state-ready', label: '완료', dot: 'var(--green)' },
  failed: { klass: 'state-fail', label: '실패', dot: 'var(--red)' },
}

type TabKey = 'transcript' | 'summary' | 'actions' | 'chat'
const TABS: ReadonlyArray<{ key: TabKey; label: string }> = [
  { key: 'transcript', label: '전사' },
  { key: 'summary', label: '회의록' },
  { key: 'actions', label: '액션 아이템' },
  { key: 'chat', label: '채팅' },
]

// ─── markdown helpers ────────────────────────────────────────────────────────

/** Inline format: **bold** → <b>, sanitized via DOMPurify */
function inlineFormat(raw: string): string {
  const html = raw.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
  return DOMPurify.sanitize(html, { ALLOWED_TAGS: ['b'] })
}

/** Render markdown (# / ## / ### headings, - bullets, - [ ] checkboxes, **bold**) to React elements. */
function renderSimpleMarkdown(text: string): JSX.Element {
  const lines = text.split('\n')
  const elements: JSX.Element[] = []
  let key = 0

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const trimmed = line.trim()
    if (!trimmed) continue

    // # H1
    if (trimmed.startsWith('# ') && !trimmed.startsWith('## ')) {
      elements.push(
        <h3
          key={key++}
          style={{
            fontSize: 15,
            fontWeight: 700,
            color: 'var(--text-hi)',
            margin: elements.length === 0 ? '0 0 10px' : '22px 0 10px',
            letterSpacing: '-0.01em',
          }}
        >
          {trimmed.slice(2)}
        </h3>,
      )
      // ## H2
    } else if (trimmed.startsWith('## ') && !trimmed.startsWith('### ')) {
      elements.push(
        <h4
          key={key++}
          style={{
            fontSize: 13.5,
            fontWeight: 600,
            color: 'var(--text-hi)',
            margin: elements.length === 0 ? '0 0 8px' : '16px 0 8px',
            letterSpacing: '-0.01em',
          }}
        >
          {trimmed.slice(3)}
        </h4>,
      )
      // ### H3
    } else if (trimmed.startsWith('### ')) {
      elements.push(
        <h5
          key={key++}
          style={{
            fontSize: 13,
            fontWeight: 600,
            color: 'var(--text-hi)',
            margin: elements.length === 0 ? '0 0 6px' : '14px 0 6px',
            letterSpacing: '-0.01em',
          }}
        >
          {trimmed.slice(4)}
        </h5>,
      )
      // - [ ] checkbox (unchecked)
    } else if (trimmed.startsWith('- [ ] ')) {
      const content = inlineFormat(trimmed.slice(6))
      elements.push(
        <div
          key={key++}
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 8,
            fontSize: 13,
            lineHeight: 1.7,
            color: 'var(--text-mid)',
            marginBottom: 2,
          }}
        >
          <span
            style={{
              flexShrink: 0,
              width: 14,
              height: 14,
              marginTop: 4,
              borderRadius: 3,
              border: '1.5px solid var(--text-lo)',
              display: 'inline-block',
            }}
          />
          <span dangerouslySetInnerHTML={{ __html: content }} />
        </div>,
      )
      // - [x] checkbox (checked)
    } else if (trimmed.startsWith('- [x] ') || trimmed.startsWith('- [X] ')) {
      const content = inlineFormat(trimmed.slice(6))
      elements.push(
        <div
          key={key++}
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 8,
            fontSize: 13,
            lineHeight: 1.7,
            color: 'var(--text-lo)',
            marginBottom: 2,
            textDecoration: 'line-through',
          }}
        >
          <span
            style={{
              flexShrink: 0,
              width: 14,
              height: 14,
              marginTop: 4,
              borderRadius: 3,
              background: 'var(--accent)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <svg width="9" height="9" viewBox="0 0 12 12" fill="none">
              <path
                d="M2.5 6l2.5 2.5 5-5"
                stroke="var(--on-accent)"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span dangerouslySetInnerHTML={{ __html: content }} />
        </div>,
      )
      // - bullet
    } else if (trimmed.startsWith('- ')) {
      const content = inlineFormat(trimmed.slice(2))
      elements.push(
        <div
          key={key++}
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 8,
            fontSize: 13,
            lineHeight: 1.7,
            color: 'var(--text-mid)',
            marginBottom: 2,
          }}
        >
          <span style={{ color: 'var(--text-lo)', flexShrink: 0, marginTop: 1 }}>•</span>
          <span dangerouslySetInnerHTML={{ __html: content }} />
        </div>,
      )
      // plain text
    } else {
      elements.push(
        <p
          key={key++}
          style={{ fontSize: 13, lineHeight: 1.7, color: 'var(--text-mid)', margin: '0 0 4px' }}
        >
          {trimmed}
        </p>,
      )
    }
  }

  return <>{elements}</>
}

// ─── helpers ─────────────────────────────────────────────────────────────────
function formatDuration(ms: number): string {
  const s = Math.floor(ms / 1000)
  const m = Math.floor(s / 60)
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

function formatMs(ms: number): string {
  const s = Math.floor(ms / 1000)
  const m = Math.floor(s / 60)
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

function formatDateKR(iso: string | null | undefined): string {
  if (!iso) return '-'
  const d = new Date(iso)
  if (isNaN(d.getTime())) return '-'
  const y = d.getFullYear()
  const mo = String(d.getMonth() + 1).padStart(2, '0')
  const da = String(d.getDate()).padStart(2, '0')
  return `${y}-${mo}-${da}`
}

function formatTimeKR(iso: string | null | undefined): string {
  if (!iso) return '-'
  const d = new Date(iso)
  if (isNaN(d.getTime())) return '-'
  return d.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })
}

// ─── speaker badge ───────────────────────────────────────────────────────────
const SPEAKER_COLORS = [
  'var(--speaker-1)',
  'var(--speaker-2)',
  'var(--speaker-3)',
  'var(--speaker-4)',
  'var(--speaker-5)',
  'var(--speaker-6)',
] as const

function speakerColor(label: string | null): string {
  if (!label) return 'var(--text-muted)'
  let n = 0
  for (let i = 0; i < label.length; i++) n += label.charCodeAt(i)
  return SPEAKER_COLORS[n % SPEAKER_COLORS.length]
}

// ─── icons ───────────────────────────────────────────────────────────────────
function MicIcon({ size = 14 }: { size?: number }): JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="9" y="2" width="6" height="11" rx="3" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M5 10a7 7 0 0 0 14 0M12 19v3M8 22h8"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  )
}

function StopIcon(): JSX.Element {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="4" y="4" width="16" height="16" rx="3" fill="currentColor" />
    </svg>
  )
}

// ─── lang toggle (proto style) ───────────────────────────────────────────────
function LangToggle({
  value,
  onChange,
}: {
  value: MeetingLanguage
  onChange: (l: MeetingLanguage) => void
}): JSX.Element {
  return (
    <div className="lang-toggle">
      {(['ko', 'en'] as MeetingLanguage[]).map((lang) => (
        <button
          key={lang}
          type="button"
          className={`lang-btn${value === lang ? ' active' : ''}`}
          onClick={() => onChange(lang)}
        >
          {lang === 'ko' ? '한국어' : 'English'}
        </button>
      ))}
    </div>
  )
}

// ─── main page ────────────────────────────────────────────────────────────────
function MeetingDetailPage(): JSX.Element {
  const { id: meetingId } = useParams<{ id: string }>()
  const queryClient = useQueryClient()

  const [error, setError] = useState<string | null>(null)
  const [language, setLanguage] = useState<MeetingLanguage>('ko')
  const [transcriptVersions, setTranscriptVersions] = useState<TranscriptVersionEntry[]>([])
  const [activeTab, setActiveTab] = useState<TabKey>('transcript')

  // Local title editing — commits via the existing update API (title field).
  const [titleDraft, setTitleDraft] = useState<string>('')
  const [titleDirty, setTitleDirty] = useState(false)

  // ── transcript editing state ───────────────────────────────────────────────
  const [editingTranscript, setEditingTranscript] = useState(false)
  const [editedSegments, setEditedSegments] = useState<Map<string, string>>(new Map())

  // ── summary editing state ─────────────────────────────────────────────────
  const [editingSummary, setEditingSummary] = useState(false)
  const [editedSummaryText, setEditedSummaryText] = useState('')
  const [editedDecisions, setEditedDecisions] = useState<string[]>([])

  // Counter to force transcript re-fetch after realtime save completes
  const [transcriptRefetchTick, setTranscriptRefetchTick] = useState(0)

  // Flat segment list derived from all versions — used for existence checks
  const allSegments = useMemo(
    () => transcriptVersions.flatMap((v) => v.segments),
    [transcriptVersions],
  )

  // realtime transcription for in-page microphone recording.
  const rt = useRealtimeTranscription()
  const [rtCollapsed, setRtCollapsed] = useState(false)

  const meetingQuery = useQuery<MeetingResponse, ApiError>({
    queryKey: queryKeys.meetings.detail(meetingId!),
    queryFn: () => api.meetings.get(meetingId!),
    enabled: !!meetingId,
    refetchInterval: (query) => (query.state.data?.status === 'ready' ? false : 3000),
  })

  const [summaryRequested, setSummaryRequested] = useState(false)
  const summaryQuery = useQuery({
    queryKey: queryKeys.meetings.summary(meetingId!),
    queryFn: () => api.meetings.getSummary(meetingId!),
    enabled: !!meetingId && (meetingQuery.data?.status === 'ready' || allSegments.length > 0),
    refetchInterval: (query) => (summaryRequested && query.state.data?.data == null ? 3000 : false),
  })

  useEffect(() => {
    if (summaryQuery.data?.data && summaryRequested) {
      setSummaryRequested(false)
    }
  }, [summaryQuery.data, summaryRequested])

  const summarizeMutation = useMutation({
    mutationFn: () => api.meetings.requestSummary(meetingId!),
    onSuccess: () => {
      setSummaryRequested(true)
      void queryClient.invalidateQueries({ queryKey: queryKeys.meetings.summary(meetingId!) })
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : String(err))
    },
  })

  // ── transcript edit mutation ───────────────────────────────────────────────
  const editTranscriptMutation = useMutation({
    mutationFn: () => {
      const segments = Array.from(editedSegments.entries()).map(([segment_id, text]) => ({
        segment_id,
        text,
      }))
      return api.meetings.editTranscript(meetingId!, { segments })
    },
    onSuccess: () => {
      setEditingTranscript(false)
      setEditedSegments(new Map())
      setTranscriptRefetchTick((t) => t + 1)
      void queryClient.invalidateQueries({ queryKey: ['meeting-summary', meetingId] })
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : '전사 저장 실패')
    },
  })

  // ── summary edit mutation ─────────────────────────────────────────────────
  const editSummaryMutation = useMutation({
    mutationFn: () =>
      api.meetings.editSummary(meetingId!, {
        summary: editedSummaryText,
        decisions: editedDecisions.filter((d) => d.trim() !== ''),
      }),
    onSuccess: () => {
      setEditingSummary(false)
      void queryClient.invalidateQueries({ queryKey: ['meeting-summary', meetingId] })
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : '회의록 저장 실패')
    },
  })

  const startEditingSummary = useCallback(() => {
    if (!summaryQuery.data?.data) return
    setEditedSummaryText(summaryQuery.data.data.summary)
    setEditedDecisions([...summaryQuery.data.data.decisions])
    setEditingSummary(true)
  }, [summaryQuery.data])

  useEffect(() => {
    if (meetingQuery.data) {
      setLanguage(meetingQuery.data.language)
      if (!titleDirty) setTitleDraft(meetingQuery.data.title)
    }
  }, [meetingQuery.data, titleDirty])

  useEffect(() => {
    if (!meetingId) {
      setTranscriptVersions([])
      return
    }

    // Always try to fetch transcript when meeting data is available.
    // The API returns transcript regardless of meeting status — don't gate on 'ready'.
    if (!meetingQuery.data) return

    void api.meetings
      .getTranscript(meetingId)
      .then((res) => {
        setTranscriptVersions(res?.versions ?? [])
      })
      .catch(() => {
        setTranscriptVersions([])
      })
  }, [meetingId, meetingQuery.data, transcriptRefetchTick])

  const langMutation = useMutation({
    mutationFn: (lang: MeetingLanguage) => api.meetings.update(meetingId!, { language: lang }),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: queryKeys.meetings.detail(meetingId!) }),
  })

  const titleMutation = useMutation({
    mutationFn: (title: string) => api.meetings.update(meetingId!, { title }),
    onSuccess: () => {
      setTitleDirty(false)
      void queryClient.invalidateQueries({ queryKey: queryKeys.meetings.detail(meetingId!) })
      void queryClient.invalidateQueries({ queryKey: queryKeys.meetings.all })
    },
    onError: (err) => setError(err instanceof Error ? err.message : '제목 저장 실패'),
  })

  const handleLangChange = (lang: MeetingLanguage): void => {
    setLanguage(lang)
    langMutation.mutate(lang)
  }

  const commitTitle = (): void => {
    const t = titleDraft.trim()
    if (!t || !meetingQuery.data) return
    if (t === meetingQuery.data.title) {
      setTitleDirty(false)
      return
    }
    titleMutation.mutate(t)
  }

  // ── realtime recording flow ───────────────────────────────────────────────
  const startRecording = async (): Promise<void> => {
    if (!meetingId) return
    try {
      await rt.start(meetingId)
    } catch (err) {
      setError(err instanceof Error ? err.message : '마이크 접근 권한이 필요합니다')
    }
  }

  const stopRecording = (): void => {
    const captured = rt.sentences.slice()
    const trailingPartial = rt.partial.trim()
    if (trailingPartial) {
      captured.push(trailingPartial)
    }
    rt.stop()
    if (meetingId && captured.length > 0) {
      void api.meetings
        .saveRealtimeTranscript(meetingId, captured)
        .then(() => {
          void queryClient.invalidateQueries({ queryKey: queryKeys.meetings.detail(meetingId) })
          void queryClient.invalidateQueries({ queryKey: ['meeting-transcript', meetingId] })
          // Trigger transcript re-fetch so the persisted segments appear
          // and the "회의록 작성" CTA becomes visible.
          setTranscriptRefetchTick((t) => t + 1)
        })
        .catch((err) => {
          setError(
            err instanceof Error ? `전사 저장 실패: ${err.message}` : '전사 저장에 실패했습니다',
          )
        })
    }
  }

  const recording = rt.recording
  const recordingMs = rt.elapsedMs
  const { connecting, sessionReady, volume } = rt
  const meeting = meetingQuery.data
  const summaryData: MeetingSummary | undefined = summaryQuery.data?.data ?? undefined

  // Derived: transcript duration (max end_ms), speakers, segment count
  const { durationMs, speakers } = useMemo(() => {
    if (allSegments.length === 0) return { durationMs: 0, speakers: [] as string[] }
    const dur = allSegments.reduce((acc, s) => Math.max(acc, s.end_ms ?? 0), 0)
    const sp = Array.from(
      new Set(allSegments.map((s) => s.speaker_label).filter((x): x is string => !!x)),
    )
    return { durationMs: dur, speakers: sp }
  }, [allSegments])

  const pill = meeting ? (PILL_CONFIG[meeting.status] ?? PILL_CONFIG.draft) : null

  if (!meetingId) {
    return (
      <AppLayout>
        <div className="flex flex-1 items-center justify-center">
          <p style={{ color: 'var(--text-muted)' }}>미팅 ID가 없습니다</p>
        </div>
      </AppLayout>
    )
  }

  // ── render helpers ────────────────────────────────────────────────────────
  const renderRecordingCard = (): JSX.Element => (
    <section className={`card-proto${recording ? ' recording' : ''}`}>
      <div className="card-body">
        <p className="card-label">오디오 입력</p>
        <p className="text-[13px] leading-relaxed" style={{ color: 'var(--text-mid)' }}>
          말하는 즉시 실시간으로 전사됩니다. 배경 소음은 자동으로 무시됩니다.
        </p>

        {/* Waveform while recording */}
        {recording && (
          <div className="mt-4 flex items-end justify-center gap-[3px]" style={{ height: 48 }}>
            {Array.from({ length: 32 }, (_, i) => {
              const mult = 0.3 + ((i * 7 + 3) % 10) / 14
              const h = Math.max(0.06, volume * mult)
              return (
                <div
                  key={i}
                  style={{
                    width: 3,
                    borderRadius: 99,
                    background: sessionReady ? 'var(--accent)' : 'var(--text-mid)',
                    opacity: 0.8,
                    height: `${Math.round(h * 100)}%`,
                    transition: 'height 80ms ease-out',
                  }}
                />
              )
            })}
          </div>
        )}

        {/* Controls */}
        <div className="mt-5 flex items-center gap-3.5">
          {!recording && !connecting && (
            <button
              type="button"
              onClick={() => {
                void startRecording()
              }}
              className="inline-flex items-center gap-[7px] rounded-[10px] px-[18px] text-[13px] font-medium"
              style={{
                height: 38,
                background: 'var(--accent)',
                color: 'var(--on-accent)',
                boxShadow: '0 2px 12px var(--accent-glow)',
                border: 'none',
                cursor: 'pointer',
              }}
            >
              <MicIcon size={14} />
              녹음 시작
            </button>
          )}

          {connecting && (
            <button
              type="button"
              disabled
              className="inline-flex items-center gap-[7px] rounded-[10px] px-[18px] text-[13px] font-medium"
              style={{
                height: 38,
                background: 'var(--accent)',
                color: 'var(--on-accent)',
                opacity: 0.6,
                border: 'none',
              }}
            >
              <svg
                style={{ animation: 'spin-proto 1s linear infinite' }}
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeOpacity="0.3"
                />
                <path
                  d="M12 2a10 10 0 0 1 10 10"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
              연결 중...
            </button>
          )}

          {recording && (
            <button
              type="button"
              onClick={stopRecording}
              className="inline-flex items-center gap-[7px] rounded-[10px] px-[18px] text-[13px] font-medium"
              style={{
                height: 38,
                background: 'var(--e3)',
                color: 'var(--red)',
                border: 'none',
                cursor: 'pointer',
              }}
            >
              <StopIcon />
              녹음 중지
            </button>
          )}

          {(recording || connecting) && (
            <>
              {recording && (
                <span
                  className="text-[15px] font-semibold tabular-nums"
                  style={{ color: 'var(--text-hi)' }}
                >
                  {formatDuration(recordingMs)}
                </span>
              )}
              <div
                className="flex items-center gap-1.5 text-xs font-medium"
                style={{ color: sessionReady ? 'var(--green)' : 'var(--amber)' }}
              >
                <span
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: '50%',
                    background: sessionReady ? 'var(--green)' : 'var(--amber)',
                    animation: sessionReady ? 'pulse-live 1.4s ease-in-out infinite' : undefined,
                  }}
                />
                {sessionReady ? '전사 활성' : '세션 준비 중'}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  )

  const renderUploadCard = (): JSX.Element | null => {
    if (recording || connecting) return null
    return (
      <InlineUpload
        meetingId={meetingId}
        onFileFinished={() => {
          void queryClient.invalidateQueries({ queryKey: queryKeys.meetings.detail(meetingId) })
        }}
      />
    )
  }

  const renderError = (msg: string): JSX.Element => (
    <div
      className="flex items-start gap-2.5 rounded-xl p-4"
      style={{ background: 'var(--red-subtle)', color: 'var(--red)', fontSize: 13 }}
    >
      <svg
        width="15"
        height="15"
        viewBox="0 0 16 16"
        fill="none"
        className="mt-0.5 flex-shrink-0"
        aria-hidden="true"
      >
        <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.25" />
        <path
          d="M8 5v3.5M8 11h.01"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
      </svg>
      <p>{msg}</p>
    </div>
  )

  const renderRealtimeCard = (): JSX.Element | null => {
    if (!(recording || connecting || rt.sentences.length > 0 || rt.partial)) return null
    return (
      <section className="card-proto">
        <div className="card-body">
          <button
            type="button"
            onClick={() => {
              if (rt.sentences.length > 0) setRtCollapsed((p) => !p)
            }}
            className="mb-3 flex w-full items-center justify-between"
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              cursor: rt.sentences.length > 0 ? 'pointer' : 'default',
            }}
          >
            <div className="flex items-center gap-2">
              {(recording || connecting) && (
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: sessionReady ? 'var(--green)' : 'var(--amber)',
                    animation: 'pulse-live 1.4s ease-in-out infinite',
                  }}
                />
              )}
              <span className="text-sm font-medium" style={{ color: 'var(--text-hi)' }}>
                {connecting && !recording
                  ? '서버 연결 중...'
                  : recording && !sessionReady
                    ? 'OpenAI 세션 준비 중 (최초 ~3초 소요)...'
                    : recording && sessionReady
                      ? '실시간 전사 중 — 말씀해 보세요'
                      : '실시간 전사 완료 ✓'}
              </span>
              {rt.sentences.length > 0 && (
                <span className="text-xs" style={{ color: 'var(--text-lo)' }}>
                  ({rt.sentences.length}문장)
                </span>
              )}
            </div>
            {rt.sentences.length > 0 && (
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                style={{
                  color: 'var(--text-lo)',
                  transform: rtCollapsed ? 'rotate(0deg)' : 'rotate(180deg)',
                  transition: 'transform 0.2s ease',
                  flexShrink: 0,
                }}
                aria-hidden="true"
              >
                <path
                  d="M4 6l4 4 4-4"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            )}
          </button>
          <div
            style={{
              display: 'grid',
              gridTemplateRows: rtCollapsed ? '0fr' : '1fr',
              transition: 'grid-template-rows 0.25s ease',
            }}
          >
            <div style={{ overflow: 'hidden' }}>
              <div className="space-y-1">
                {rt.sentences.map((sentence, idx) => (
                  <p
                    key={idx}
                    className="text-sm leading-relaxed"
                    style={{ color: 'var(--text-hi)' }}
                  >
                    {sentence}
                  </p>
                ))}
              </div>
            </div>
          </div>
          {rt.partial && (
            <p className="mt-1 text-sm italic leading-relaxed" style={{ color: 'var(--text-lo)' }}>
              {rt.partial}
            </p>
          )}
        </div>
      </section>
    )
  }

  const renderSegmentList = (segments: TranscriptSegment[]): JSX.Element => (
    <div className="overflow-y-auto pr-1" style={{ maxHeight: 480 }}>
      {segments.map((seg, idx) => {
        const prevSeg = idx > 0 ? segments[idx - 1] : null
        const showSpeaker = !!seg.speaker_label && seg.speaker_label !== prevSeg?.speaker_label
        const color = speakerColor(seg.speaker_label ?? null)
        return (
          <div
            key={seg.id ?? idx}
            className="flex gap-4 py-3"
            style={{ borderBottom: '1px solid var(--border-subtle)' }}
          >
            <span
              className="tabular-nums"
              style={{
                fontSize: 10,
                color: 'var(--text-lo)',
                minWidth: 32,
                paddingTop: 3,
                flexShrink: 0,
                lineHeight: 1.75,
              }}
            >
              {formatMs(seg.start_ms)}
            </span>
            <div className="flex-1 min-w-0">
              {showSpeaker && (
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    color,
                    marginBottom: 3,
                    letterSpacing: '0.01em',
                  }}
                >
                  {seg.speaker_label}
                </div>
              )}
              {editingTranscript ? (
                <textarea
                  defaultValue={seg.text}
                  onChange={(e) => {
                    const val = e.target.value
                    setEditedSegments((prev) => {
                      const next = new Map(prev)
                      if (val === seg.text) {
                        next.delete(seg.id)
                      } else {
                        next.set(seg.id, val)
                      }
                      return next
                    })
                  }}
                  rows={2}
                  style={{
                    width: '100%',
                    fontSize: 14.5,
                    lineHeight: 1.75,
                    color: 'var(--text-hi)',
                    wordBreak: 'keep-all',
                    background: 'var(--e1)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 6,
                    padding: '4px 8px',
                    resize: 'vertical',
                    fontFamily: 'inherit',
                  }}
                />
              ) : (
                <p
                  style={{
                    fontSize: 14.5,
                    lineHeight: 1.75,
                    color: 'var(--text-hi)',
                    wordBreak: 'keep-all',
                  }}
                >
                  {seg.text}
                </p>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )

  const renderPersistedTranscript = (): JSX.Element | null => {
    if (transcriptVersions.length === 0) return null
    return (
      <div className="space-y-4">
        {transcriptVersions.map((ver, vIdx) => (
          <section key={ver.version_id} className="card-proto">
            <div className="card-body">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="card-label" style={{ marginBottom: 0 }}>
                    {transcriptVersions.length > 1 ? `전사 #${vIdx + 1}` : '전사'}
                  </span>
                  <span className="text-[11px]" style={{ color: 'var(--text-lo)' }}>
                    {`${ver.segments.length}개 세그먼트`}
                  </span>
                  {transcriptVersions.length > 1 && (
                    <span className="text-[10px]" style={{ color: 'var(--text-lo)' }}>
                      {new Date(ver.created_at).toLocaleString('ko-KR', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  )}
                </div>
                {!editingTranscript ? (
                  <button
                    type="button"
                    className="text-xs font-medium"
                    style={{
                      color: 'var(--accent)',
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                    }}
                    onClick={() => {
                      setEditedSegments(new Map())
                      setEditingTranscript(true)
                    }}
                  >
                    편집
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className="text-xs font-medium"
                      style={{
                        color: 'var(--text-lo)',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                      }}
                      onClick={() => {
                        setEditingTranscript(false)
                        setEditedSegments(new Map())
                      }}
                    >
                      취소
                    </button>
                    <button
                      type="button"
                      className="text-xs font-medium rounded-md px-3 py-1"
                      style={{
                        background: 'var(--accent)',
                        color: 'var(--on-accent)',
                        border: 'none',
                        cursor: editedSegments.size === 0 ? 'not-allowed' : 'pointer',
                        opacity: editedSegments.size === 0 ? 0.4 : 1,
                      }}
                      disabled={editedSegments.size === 0 || editTranscriptMutation.isPending}
                      onClick={() => editTranscriptMutation.mutate()}
                    >
                      {editTranscriptMutation.isPending ? '저장 중...' : '저장'}
                    </button>
                  </div>
                )}
              </div>
              {renderSegmentList(ver.segments)}
            </div>
          </section>
        ))}
      </div>
    )
  }

  const renderSummaryCard = (): JSX.Element | null => {
    if (!(meeting?.status === 'ready' || allSegments.length > 0)) return null

    const isGenerating = summaryRequested && summaryData == null

    if (summaryData) {
      // ── editing mode ──────────────────────────────────────────────────────
      if (editingSummary) {
        return (
          <section className="card-proto">
            <div className="card-body">
              <div className="mb-3 flex items-center justify-between">
                <p className="card-label" style={{ marginBottom: 0 }}>
                  회의록 편집
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="text-xs font-medium"
                    style={{
                      color: 'var(--text-lo)',
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                    }}
                    onClick={() => setEditingSummary(false)}
                  >
                    취소
                  </button>
                  <button
                    type="button"
                    className="text-xs font-medium rounded-md px-3 py-1"
                    style={{
                      background: 'var(--accent)',
                      color: 'var(--on-accent)',
                      border: 'none',
                      cursor: 'pointer',
                    }}
                    disabled={editSummaryMutation.isPending}
                    onClick={() => editSummaryMutation.mutate()}
                  >
                    {editSummaryMutation.isPending ? '저장 중...' : '저장'}
                  </button>
                </div>
              </div>

              <p className="text-xs font-medium mb-1" style={{ color: 'var(--text-mid)' }}>
                요약
              </p>
              <textarea
                value={editedSummaryText}
                onChange={(e) => setEditedSummaryText(e.target.value)}
                rows={18}
                style={{
                  width: '100%',
                  minHeight: 320,
                  fontSize: 14,
                  lineHeight: 1.7,
                  color: 'var(--text-hi)',
                  background: 'var(--e1)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 6,
                  padding: '8px 10px',
                  resize: 'vertical',
                  fontFamily: 'inherit',
                }}
              />

              <div className="mt-4">
                <p className="text-xs font-medium mb-2" style={{ color: 'var(--text-mid)' }}>
                  결정사항
                </p>
                {editedDecisions.map((d, i) => (
                  <div key={i} className="flex items-center gap-2 mb-2">
                    <input
                      type="text"
                      value={d}
                      onChange={(e) => {
                        const next = [...editedDecisions]
                        next[i] = e.target.value
                        setEditedDecisions(next)
                      }}
                      style={{
                        flex: 1,
                        fontSize: 13,
                        color: 'var(--text-hi)',
                        background: 'var(--e1)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: 6,
                        padding: '4px 8px',
                        fontFamily: 'inherit',
                      }}
                    />
                    <button
                      type="button"
                      className="text-xs"
                      style={{
                        color: 'var(--red)',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                      }}
                      onClick={() => setEditedDecisions(editedDecisions.filter((_, j) => j !== i))}
                    >
                      삭제
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className="text-xs font-medium"
                  style={{
                    color: 'var(--accent)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                  }}
                  onClick={() => setEditedDecisions([...editedDecisions, ''])}
                >
                  + 결정사항 추가
                </button>
              </div>
            </div>
          </section>
        )
      }

      // ── read mode ─────────────────────────────────────────────────────────
      return (
        <section className="card-proto">
          <div className="card-body">
            <div className="mb-3 flex items-center justify-between">
              <p className="card-label" style={{ marginBottom: 0 }}>
                회의록
              </p>
              <button
                type="button"
                className="text-xs font-medium"
                style={{
                  color: 'var(--accent)',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                }}
                onClick={startEditingSummary}
              >
                편집
              </button>
            </div>
            {summaryData.is_outdated && (
              <div
                className="mb-3 flex items-center gap-2 rounded-lg px-3 py-2 text-xs"
                style={{ background: 'var(--amber-subtle)', color: 'var(--amber)' }}
              >
                전사가 수정되어 회의록이 최신이 아닐 수 있습니다
              </div>
            )}
            <div className="summary-body">{renderSimpleMarkdown(summaryData.summary)}</div>

            {summaryData.decisions.length > 0 && (
              <div className="mt-5">
                <p className="card-label" style={{ marginBottom: 10 }}>
                  결정사항
                </p>
                <ul className="space-y-1.5">
                  {summaryData.decisions.map((d, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2 text-[13px] leading-relaxed"
                      style={{ color: 'var(--text-mid)' }}
                    >
                      <span style={{ color: 'var(--text-lo)' }}>•</span>
                      <span>{d}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )
    }

    if (isGenerating || summarizeMutation.isPending) {
      return (
        <section className="card-proto">
          <div className="card-body flex items-center gap-3">
            <svg
              style={{ animation: 'spin-proto 1s linear infinite' }}
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
            >
              <circle
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="2"
                strokeOpacity="0.3"
              />
              <path
                d="M12 2a10 10 0 0 1 10 10"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
            <span className="text-sm" style={{ color: 'var(--text-mid)' }}>
              회의록 생성 중...
            </span>
          </div>
        </section>
      )
    }

    const canRequest = allSegments.length > 0
    return (
      <section className="card-proto">
        <div className="card-body">
          <p className="card-label">회의록</p>
          <p className="text-sm" style={{ color: 'var(--text-mid)' }}>
            전사가 완료되었습니다. 버튼을 누르면 회의록(요약 · 결정사항 · 액션아이템)이 작성됩니다.
          </p>
          <button
            type="button"
            onClick={() => {
              summarizeMutation.mutate()
              setActiveTab('summary')
            }}
            disabled={!canRequest || summarizeMutation.isPending}
            className="mt-4 inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-40"
            style={{
              background: 'var(--accent)',
              color: 'var(--on-accent)',
              boxShadow: '0 2px 12px var(--accent-glow)',
              border: 'none',
              cursor: 'pointer',
            }}
          >
            회의록 작성
          </button>
          {!canRequest && (
            <p className="mt-2 text-xs" style={{ color: 'var(--text-lo)' }}>
              전사된 내용이 아직 없습니다.
            </p>
          )}
        </div>
      </section>
    )
  }

  const renderActionsTab = (): JSX.Element => {
    if (!summaryData || summaryData.action_items.length === 0) {
      return (
        <section className="card-proto">
          <div className="card-body">
            <p className="card-label">액션 아이템</p>
            <p className="text-sm" style={{ color: 'var(--text-mid)' }}>
              아직 액션 아이템이 없습니다. 회의록을 먼저 생성해 주세요.
            </p>
          </div>
        </section>
      )
    }
    return (
      <section className="card-proto">
        <div className="card-body">
          <p className="card-label">액션 아이템</p>
          <div className="action-list">
            {summaryData.action_items.map((item, i) => (
              <div key={i} className="action-item">
                <span className="check-box" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    )
  }

  const renderChatTab = (): JSX.Element => (
    <section className="card-proto">
      <div className="card-body flex flex-col items-center gap-2 py-16 text-center">
        <p className="card-label">채팅</p>
        <p className="text-sm" style={{ color: 'var(--text-mid)' }}>
          회의 기반 채팅은 준비 중입니다.
        </p>
      </div>
    </section>
  )

  // ── Export buttons ────────────────────────────────────────────────────────
  const handleCopy = async (): Promise<void> => {
    if (!summaryData && allSegments.length === 0) return
    const parts: string[] = []
    if (meeting?.title) parts.push(`# ${meeting.title}`)
    if (summaryData?.summary) {
      parts.push('\n## 요약\n' + summaryData.summary)
    }
    if (summaryData && summaryData.decisions.length > 0) {
      parts.push('\n## 결정사항\n' + summaryData.decisions.map((d) => `- ${d}`).join('\n'))
    }
    if (summaryData && summaryData.action_items.length > 0) {
      parts.push('\n## 액션아이템\n' + summaryData.action_items.map((d) => `- [ ] ${d}`).join('\n'))
    }
    if (allSegments.length > 0) {
      parts.push(
        '\n## 전사\n' +
          allSegments
            .map(
              (s) =>
                `[${formatMs(s.start_ms)}] ${s.speaker_label ? `${s.speaker_label}: ` : ''}${s.text}`,
            )
            .join('\n'),
      )
    }
    try {
      await navigator.clipboard.writeText(parts.join('\n'))
    } catch {
      setError('클립보드 복사에 실패했습니다')
    }
  }

  return (
    <AppLayout>
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Page head */}
        <div className="page-head">
          <div className="breadcrumb">
            <span>미팅</span>
            <svg width="10" height="10" viewBox="0 0 12 12" fill="none" aria-hidden="true">
              <path
                d="M4 2l4 4-4 4"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>{formatDateKR(meeting?.created_at)}</span>
            {pill && (
              <span className={`state-pill ${pill.klass}`} style={{ marginLeft: 8 }}>
                <span className="state-pill-dot" style={{ background: pill.dot }} />
                {pill.label}
              </span>
            )}
            <div style={{ marginLeft: 'auto' }}>
              <LangToggle value={language} onChange={handleLangChange} />
            </div>
          </div>
          <div className="page-title-wrap">
            <input
              className="page-title"
              type="text"
              value={titleDraft}
              placeholder="제목 없음"
              onChange={(e) => {
                setTitleDraft(e.target.value)
                setTitleDirty(true)
              }}
              onBlur={() => {
                if (titleDirty) commitTitle()
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  ;(e.target as HTMLInputElement).blur()
                } else if (e.key === 'Escape') {
                  if (meeting) setTitleDraft(meeting.title)
                  setTitleDirty(false)
                  ;(e.target as HTMLInputElement).blur()
                }
              }}
              aria-label="회의록 제목"
            />
          </div>
        </div>

        {/* Tab bar */}
        <div className="tab-bar">
          {TABS.map((t) => {
            const lockTabs = recording || connecting
            const isLocked = lockTabs && t.key !== 'transcript'
            return (
              <button
                key={t.key}
                type="button"
                className={`tab${activeTab === t.key ? ' active' : ''}`}
                onClick={() => {
                  if (lockTabs) return
                  setActiveTab(t.key)
                }}
                disabled={isLocked}
                title={isLocked ? '녹음 중에는 탭을 전환할 수 없습니다' : undefined}
                style={isLocked ? { opacity: 0.4, cursor: 'not-allowed' } : undefined}
              >
                {t.label}
              </button>
            )
          })}
        </div>

        {/* Content */}
        <div className="content-scroll">
          <div className="content-grid">
            {/* Left — tab content */}
            <div className="flex flex-col gap-4">
              {meetingQuery.isError && renderError('미팅을 불러오지 못했습니다')}
              {error && renderError(error)}
              {rt.error && renderError(rt.error)}

              {activeTab === 'transcript' && (
                <>
                  {renderRecordingCard()}
                  {renderUploadCard()}
                  {renderRealtimeCard()}
                  {renderPersistedTranscript()}
                  {/* CTA: 회의록 생성/재작성 버튼 (전사가 있을 때만) */}
                  {allSegments.length > 0 && !recording && !connecting && (
                    <section className="card-proto">
                      <div className="card-body flex items-center justify-between">
                        <p className="text-sm" style={{ color: 'var(--text-mid)' }}>
                          {summaryData
                            ? summaryData.is_outdated
                              ? '전사가 수정되었습니다. 회의록을 다시 생성하세요.'
                              : '회의록이 생성되었습니다.'
                            : '전사가 완료되었습니다. 회의록을 생성하세요.'}
                        </p>
                        {summarizeMutation.isPending || (summaryRequested && !summaryData) ? (
                          <div className="flex items-center gap-2">
                            <svg
                              style={{ animation: 'spin-proto 1s linear infinite' }}
                              width="14"
                              height="14"
                              viewBox="0 0 24 24"
                              fill="none"
                              aria-hidden="true"
                            >
                              <circle
                                cx="12"
                                cy="12"
                                r="10"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeOpacity="0.3"
                              />
                              <path
                                d="M12 2a10 10 0 0 1 10 10"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                              />
                            </svg>
                            <span className="text-sm" style={{ color: 'var(--text-mid)' }}>
                              생성 중...
                            </span>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium"
                            style={{
                              background: 'var(--accent)',
                              color: 'var(--on-accent)',
                              boxShadow: '0 2px 12px var(--accent-glow)',
                              border: 'none',
                              cursor: 'pointer',
                            }}
                            onClick={() => {
                              summarizeMutation.mutate()
                              setActiveTab('summary')
                            }}
                          >
                            {summaryData ? '회의록 재작성' : '회의록 생성'}
                          </button>
                        )}
                      </div>
                    </section>
                  )}
                </>
              )}

              {activeTab === 'summary' && renderSummaryCard()}
              {activeTab === 'actions' && renderActionsTab()}
              {activeTab === 'chat' && renderChatTab()}
            </div>

            {/* Right — side panel (always visible) */}
            <aside className="side-stack">
              {/* Info card */}
              <div className="side-card">
                <p className="side-title">정보</p>
                <div className="info-row">
                  <span className="info-key">날짜</span>
                  <span className="info-val">{formatDateKR(meeting?.created_at)}</span>
                </div>
                <div className="info-row">
                  <span className="info-key">시간</span>
                  <span className="info-val">
                    {formatTimeKR(meeting?.created_at)}
                    {durationMs > 0 && (
                      <>
                        {' · '}
                        {Math.max(1, Math.round(durationMs / 60000))}분
                      </>
                    )}
                  </span>
                </div>
                <div className="info-row">
                  <span className="info-key">참석자</span>
                  <span className="info-val">
                    {speakers.length > 0 ? speakers.join(', ') : '—'}
                  </span>
                </div>
              </div>

              {/* Summary side card — short 3-5 line overview */}
              {summaryData?.summary && (
                <div className="side-card">
                  <p className="side-title">회의 요약</p>
                  <p
                    className="summary-body"
                    style={{
                      whiteSpace: 'pre-wrap',
                      fontSize: 12,
                      lineHeight: 1.6,
                      color: 'var(--text-mid)',
                    }}
                  >
                    {summaryData.short_summary ||
                      summaryData.summary.slice(0, 200) +
                        (summaryData.summary.length > 200 ? '…' : '')}
                  </p>
                </div>
              )}

              {/* Action items side card */}
              {summaryData && summaryData.action_items.length > 0 && (
                <div className="side-card">
                  <p className="side-title">액션 아이템</p>
                  <div className="action-list">
                    {summaryData.action_items.slice(0, 5).map((item, i) => (
                      <div key={i} className="action-item">
                        <span className="check-box" />
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Export card */}
              <div className="side-card">
                <p className="side-title">내보내기</p>
                <div className="export-row">
                  <button
                    type="button"
                    className="btn-export"
                    onClick={() => {
                      void handleCopy()
                    }}
                    disabled={!summaryData && allSegments.length === 0}
                    title="클립보드로 복사"
                  >
                    복사
                  </button>
                  <button type="button" className="btn-export" disabled title="준비 중">
                    Notion
                  </button>
                  <button type="button" className="btn-export" disabled title="준비 중">
                    PDF
                  </button>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </div>
    </AppLayout>
  )
}

export default MeetingDetailPage
