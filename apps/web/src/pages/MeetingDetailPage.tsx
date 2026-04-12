import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AudioMime, MeetingLanguage, MeetingResponse, MeetingSummary, ShareLinkResponse, SpeakerResponse } from '@meetflow/shared-types';
import { api, ApiError, getAccessToken, getApiBase, type TranscriptSegment } from '../lib/api';
import { useRealtimeTranscription } from '../hooks/useRealtimeTranscription';
import { useActionItemState } from '../hooks/useActionItemState';
import { formatMeetingAsMarkdown, copyToClipboard, downloadAsFile } from '../utils/exportMarkdown';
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

type TabId = 'transcript' | 'summary' | 'actions' | 'chat';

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

const STATUS_CONFIG: Record<string, { label: string; dot: string; cls: string }> = {
  draft: { label: '초안', dot: 'var(--text-muted)', cls: 'draft' },
  recording: { label: '녹음 중', dot: 'var(--accent)', cls: 'active' },
  uploaded: { label: '업로드됨', dot: 'var(--amber)', cls: 'active' },
  processing: { label: '처리 중', dot: 'var(--accent)', cls: 'active' },
  ready: { label: '완료', dot: 'var(--green)', cls: 'ready' },
  failed: { label: '실패', dot: 'var(--red)', cls: 'fail' },
};

const TAB_LABELS: Record<TabId, string> = {
  transcript: '전사',
  summary: '요약',
  actions: '액션 아이템',
  chat: '채팅',
};

// ─── shared styles ───────────────────────────────────────────────────────────
const cardStyle: React.CSSProperties = {
  background: 'var(--e1)',
  borderRadius: 'var(--radius)',
  boxShadow: 'var(--shadow-card)',
  overflow: 'hidden',
};

const cardBodyStyle: React.CSSProperties = {
  padding: '24px',
};

const cardLabelStyle: React.CSSProperties = {
  fontSize: '11px',
  fontWeight: 600,
  letterSpacing: '0.06em',
  textTransform: 'uppercase' as const,
  color: 'var(--text-muted)',
  marginBottom: '16px',
};

const sideTitleStyle: React.CSSProperties = {
  fontSize: '10.5px',
  fontWeight: 600,
  letterSpacing: '0.06em',
  textTransform: 'uppercase' as const,
  color: 'var(--text-muted)',
  marginBottom: '14px',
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

function ChevronRightIcon(): JSX.Element {
  return (
    <svg width="10" height="10" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path d="M4 2l4 4-4 4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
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
    <div style={{
      display: 'flex',
      background: 'var(--e2)',
      borderRadius: '8px',
      padding: '3px',
      gap: '2px',
    }}>
      {(['ko', 'en'] as MeetingLanguage[]).map((lang) => (
        <button
          key={lang}
          type="button"
          onClick={() => onChange(lang)}
          style={{
            border: 'none',
            borderRadius: '6px',
            padding: '4px 10px',
            fontSize: '11px',
            fontWeight: 500,
            fontFamily: 'inherit',
            cursor: 'pointer',
            transition: 'background 0.1s, color 0.1s',
            background: value === lang ? 'var(--e3)' : 'transparent',
            color: value === lang ? 'var(--text-primary)' : 'var(--text-muted)',
          }}
        >
          {lang === 'ko' ? '한국어' : 'English'}
        </button>
      ))}
    </div>
  );
}

// ─── state pill ──────────────────────────────────────────────────────────────
function StatePill({ status }: { status: string }): JSX.Element {
  const cfg = STATUS_CONFIG[status] ?? { label: status, dot: 'var(--text-muted)', cls: 'draft' };
  const bgMap: Record<string, string> = {
    draft: 'var(--e2)',
    active: 'var(--accent-subtle)',
    ready: 'var(--green-subtle)',
    fail: 'var(--red-subtle)',
  };
  const colorMap: Record<string, string> = {
    draft: 'var(--text-secondary)',
    active: 'var(--accent)',
    ready: 'var(--green)',
    fail: 'var(--red)',
  };
  return (
    <span style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: '4px',
      padding: '2px 8px',
      borderRadius: '99px',
      fontSize: '10.5px',
      fontWeight: 500,
      background: bgMap[cfg.cls] ?? 'var(--e2)',
      color: colorMap[cfg.cls] ?? 'var(--text-secondary)',
    }}>
      <span style={{
        width: '5px', height: '5px', borderRadius: '50%',
        background: cfg.dot,
      }} />
      {cfg.label}
    </span>
  );
}

// ─── progress section ─────────────────────────────────────────────────────────
const STEPS: Phase[] = ['uploading', 'enqueued', 'active', 'progress', 'completed'];

function ProgressSection({ phase, progress }: { phase: Phase; progress: number }): JSX.Element {
  const effectiveProgress = phase === 'completed' ? 100 : progress;
  const barColor =
    phase === 'completed' ? 'var(--green)' : phase === 'failed' ? 'var(--red)' : 'var(--accent)';
  const stepIdx = STEPS.indexOf(phase);

  return (
    <div style={{ padding: '4px 0' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
        <span style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
          {PHASE_LABEL[phase]}
        </span>
        <span style={{ fontSize: '12.5px', fontVariantNumeric: 'tabular-nums', color: barColor }}>
          {phase === 'completed' ? '완료' : phase === 'failed' ? '실패' : `${effectiveProgress}%`}
        </span>
      </div>
      <div style={{
        height: '4px', borderRadius: '99px',
        background: 'var(--e3)', overflow: 'hidden', marginBottom: '12px',
      }}>
        <div style={{
          height: '100%', borderRadius: '99px',
          transition: 'width 0.4s ease, background 0.3s',
          width: `${effectiveProgress}%`, background: barColor,
        }} />
      </div>
      <div style={{ display: 'flex' }}>
        {STEPS.map((step, idx) => {
          const done = idx < stepIdx || phase === 'completed';
          const current = step === phase && phase !== 'completed';
          return (
            <div key={step} style={{ flex: 1, display: 'flex', alignItems: 'center' }}>
              <span style={{
                flex: 1, textAlign: 'center' as const, fontSize: '10px', fontWeight: 500,
                color: done ? 'var(--green)' : current ? 'var(--accent)' : 'var(--text-muted)',
              }}>
                {PHASE_LABEL[step]}
              </span>
              {idx < STEPS.length - 1 && (
                <div style={{
                  width: '10px', height: '1px', flexShrink: 0,
                  background: done ? 'var(--green)' : 'var(--border-subtle, var(--main-border))',
                }} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── side cards ──────────────────────────────────────────────────────────────
function InfoSideCard({ meeting }: { meeting: MeetingResponse }): JSX.Element {
  const created = new Date(meeting.created_at);
  const dateStr = created.toISOString().slice(0, 10);
  const timeStr = created.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });

  const rows: [string, string][] = [
    ['날짜', dateStr],
    ['시간', timeStr],
    ['언어', meeting.language === 'ko' ? '한국어' : 'English'],
  ];

  return (
    <div style={{ ...cardStyle, padding: '20px' }}>
      <p style={sideTitleStyle}>정보</p>
      {rows.map(([key, val]) => (
        <div key={key} style={{
          display: 'flex', alignItems: 'flex-start', gap: '10px',
          marginBottom: '10px', fontSize: '13px',
        }}>
          <span style={{ color: 'var(--text-muted)', minWidth: '44px', flexShrink: 0, paddingTop: '1px' }}>
            {key}
          </span>
          <span style={{ color: 'var(--text-secondary)', lineHeight: 1.5 }}>{val}</span>
        </div>
      ))}
    </div>
  );
}

function SummarySideCard({ summary }: { summary: MeetingSummary }): JSX.Element {
  return (
    <div style={{ ...cardStyle, padding: '20px' }}>
      <p style={sideTitleStyle}>요약</p>
      {summary.is_outdated && (
        <div style={{
          background: 'var(--red-subtle)', borderRadius: '8px',
          padding: '8px 12px', marginBottom: '12px',
          fontSize: '12px', color: 'var(--amber)',
          display: 'flex', alignItems: 'center', gap: '6px',
        }}>
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M8 1.5L14.5 13H1.5L8 1.5z" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round" />
            <path d="M8 6v3.5M8 11.5h.01" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
          </svg>
          전사가 수정되어 최신이 아닐 수 있습니다
        </div>
      )}
      <p style={{
        fontSize: '13px', lineHeight: 1.7, color: 'var(--text-secondary)',
        wordBreak: 'keep-all' as const,
      }}>
        {summary.summary}
      </p>
      {summary.decisions.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap' as const, gap: '6px', marginTop: '12px' }}>
          {summary.decisions.map((d, i) => (
            <span key={i} style={{
              padding: '3px 9px', borderRadius: '6px', fontSize: '11.5px',
              fontWeight: 500, background: 'var(--e3)', color: 'var(--text-secondary)',
            }}>{d}</span>
          ))}
        </div>
      )}
    </div>
  );
}

function ActionsSideCard({ items, summaryId }: { items: string[]; summaryId?: string }): JSX.Element {
  const { checked, toggle } = useActionItemState(summaryId, items.length);
  return (
    <div style={{ ...cardStyle, padding: '20px' }}>
      <p style={sideTitleStyle}>액션 아이템</p>
      <div style={{ display: 'flex', flexDirection: 'column' as const, gap: '8px' }}>
        {items.map((item, i) => (
          <button
            key={i}
            type="button"
            onClick={() => toggle(i)}
            style={{
              display: 'flex', alignItems: 'flex-start', gap: '10px',
              fontSize: '13px', lineHeight: 1.5,
              color: checked[i] ? 'var(--text-muted)' : 'var(--text-secondary)',
              background: 'none', border: 'none', padding: 0,
              cursor: 'pointer', textAlign: 'left' as const,
              fontFamily: 'inherit',
              transition: 'color 0.15s',
            }}
          >
            <div style={{
              width: '15px', height: '15px', borderRadius: '4px',
              border: `1.5px solid ${checked[i] ? 'var(--accent)' : 'var(--border-subtle, var(--main-border))'}`,
              background: checked[i] ? 'var(--accent)' : 'transparent',
              flexShrink: 0, marginTop: '1px',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              transition: 'background 0.15s, border-color 0.15s',
            }}>
              {checked[i] && (
                <svg width="9" height="9" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                  <path d="M2.5 6.5L5 9l4.5-6" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </div>
            <span style={{
              textDecoration: checked[i] ? 'line-through' : 'none',
              transition: 'text-decoration 0.15s',
            }}>{item}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── speaker inline edit ────────────────────────────────────────────────────
function SpeakerLabel({
  label,
  speakerId,
  speakers,
  onRename,
}: {
  label: string;
  speakerId: string | null;
  speakers: SpeakerResponse[];
  onRename: (speakerId: string, displayName: string) => void;
}): JSX.Element {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(label);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { setValue(label); }, [label]);
  useEffect(() => { if (editing) inputRef.current?.focus(); }, [editing]);

  const commitEdit = (): void => {
    setEditing(false);
    const trimmed = value.trim();
    if (!trimmed || trimmed === label || !speakerId) return;
    // Find matching speaker by id
    const speaker = speakers.find((s) => s.id === speakerId);
    if (speaker) {
      onRename(speaker.id, trimmed);
    }
  };

  if (editing) {
    return (
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={commitEdit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'Escape') { setValue(label); setEditing(false); }
        }}
        style={{
          fontSize: '11px', fontWeight: 600,
          color: 'var(--accent)', marginBottom: '3px',
          letterSpacing: '0.01em',
          background: 'var(--e2)', border: '1px solid var(--accent)',
          borderRadius: '4px', padding: '1px 6px',
          outline: 'none', fontFamily: 'inherit',
          width: '120px',
        }}
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => { if (speakerId) setEditing(true); }}
      title={speakerId ? '클릭하여 화자 이름 편집' : undefined}
      style={{
        fontSize: '11px', fontWeight: 600,
        color: 'var(--text-secondary)', marginBottom: '3px',
        letterSpacing: '0.01em',
        background: 'none', border: 'none', padding: 0,
        cursor: speakerId ? 'pointer' : 'default',
        fontFamily: 'inherit', textAlign: 'left' as const,
        transition: 'color 0.1s',
      }}
      onMouseEnter={(e) => { if (speakerId) (e.currentTarget as HTMLElement).style.color = 'var(--accent)'; }}
      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = 'var(--text-secondary)'; }}
    >
      {label}
    </button>
  );
}

// ─── segment inline edit ────────────────────────────────────────────────────
function SegmentText({
  segment,
  onSave,
  isSaving,
}: {
  segment: TranscriptSegment;
  onSave: (id: string, text: string) => void;
  isSaving: boolean;
}): JSX.Element {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(segment.text);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { setValue(segment.text); }, [segment.text]);
  useEffect(() => {
    if (editing && textareaRef.current) {
      textareaRef.current.focus();
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = textareaRef.current.scrollHeight + 'px';
    }
  }, [editing]);

  const commitEdit = (): void => {
    setEditing(false);
    const trimmed = value.trim();
    if (!trimmed || trimmed === segment.text || !segment.id) return;
    onSave(segment.id, trimmed);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>): void => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      commitEdit();
    }
    if (e.key === 'Escape') {
      setValue(segment.text);
      setEditing(false);
    }
  };

  if (editing) {
    return (
      <div style={{ position: 'relative' }}>
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            e.target.style.height = 'auto';
            e.target.style.height = e.target.scrollHeight + 'px';
          }}
          onBlur={commitEdit}
          onKeyDown={handleKeyDown}
          disabled={isSaving}
          style={{
            fontSize: '14.5px', lineHeight: 1.75,
            color: 'var(--text-primary)',
            wordBreak: 'keep-all' as const,
            background: 'var(--e2)',
            border: '1px solid var(--accent)',
            borderRadius: '6px',
            padding: '6px 8px',
            outline: 'none',
            fontFamily: 'inherit',
            width: '100%',
            resize: 'none',
            overflow: 'hidden',
            opacity: isSaving ? 0.6 : 1,
          }}
        />
        <div style={{
          display: 'flex', gap: '6px', marginTop: '4px',
          fontSize: '11px', color: 'var(--text-muted)',
        }}>
          <span>Enter: 저장</span>
          <span>Shift+Enter: 줄바꿈</span>
          <span>Esc: 취소</span>
        </div>
      </div>
    );
  }

  return (
    <p
      role="button"
      tabIndex={0}
      onClick={() => { if (segment.id) setEditing(true); }}
      onKeyDown={(e) => { if (e.key === 'Enter' && segment.id) setEditing(true); }}
      title={segment.id ? '클릭하여 텍스트 편집' : undefined}
      style={{
        fontSize: '14.5px', lineHeight: 1.75,
        color: 'var(--text-primary)',
        wordBreak: 'keep-all' as const,
        cursor: segment.id ? 'text' : 'default',
        borderRadius: '4px',
        padding: '0 2px',
        margin: '0 -2px',
        transition: 'background 0.1s',
      }}
      onMouseEnter={(e) => { if (segment.id) (e.currentTarget as HTMLElement).style.background = 'var(--e2)'; }}
      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
    >
      {segment.text}
    </p>
  );
}

// ─── share icon ──────────────────────────────────────────────────────────────
function ShareIcon({ size = 16 }: { size?: number }): JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="18" cy="5" r="3" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="6" cy="12" r="3" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="18" cy="19" r="3" stroke="currentColor" strokeWidth="1.5" />
      <path d="M8.59 13.51l6.83 3.98M15.41 6.51l-6.82 3.98" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

// ─── share modal ────────────────────────────────────────────────────────────
function ShareModal({
  meetingId,
  open,
  onClose,
}: {
  meetingId: string;
  open: boolean;
  onClose: () => void;
}): JSX.Element | null {
  const queryClient = useQueryClient();
  const [permission, setPermission] = useState<'view' | 'comment'>('view');
  const [expiry, setExpiry] = useState<number | undefined>(7);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const linksQuery = useQuery({
    queryKey: ['share-links', meetingId],
    queryFn: () => api.shares.list(meetingId),
    enabled: open,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      api.shares.create(meetingId, {
        permission,
        expires_in_days: expiry,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['share-links', meetingId] });
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (id: string) => api.shares.revoke(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['share-links', meetingId] });
    },
  });

  const handleCopy = (link: ShareLinkResponse): void => {
    void navigator.clipboard.writeText(link.url).then(() => {
      setCopiedId(link.id);
      setTimeout(() => setCopiedId(null), 2000);
    });
  };

  if (!open) return null;

  const links = linksQuery.data ?? [];
  const activeLinks = links.filter((l) => !l.revoked_at);

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 1000,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'rgba(0,0,0,0.5)',
      }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}
      role="dialog"
      aria-modal="true"
      aria-label="공유 링크 관리"
    >
      <div style={{
        background: 'var(--e1)', borderRadius: '12px',
        boxShadow: '0 8px 32px rgba(0,0,0,0.2)',
        width: '460px', maxHeight: '80vh', overflow: 'auto',
        padding: '24px',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <h2 style={{ fontSize: '16px', fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
            공유 링크 관리
          </h2>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              color: 'var(--text-muted)', padding: '4px',
            }}
            aria-label="닫기"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {/* Create new link */}
        <div style={{
          background: 'var(--e2)', borderRadius: '8px', padding: '16px',
          marginBottom: '16px',
        }}>
          <p style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '12px' }}>
            새 링크 생성
          </p>
          <div style={{ display: 'flex', gap: '12px', marginBottom: '12px' }}>
            <div style={{ flex: 1 }}>
              <label style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                권한
              </label>
              <select
                value={permission}
                onChange={(e) => setPermission(e.target.value as 'view' | 'comment')}
                style={{
                  width: '100%', padding: '6px 8px', borderRadius: '6px',
                  border: '1px solid var(--border-subtle, var(--main-border))',
                  background: 'var(--e1)', color: 'var(--text-primary)',
                  fontSize: '13px', fontFamily: 'inherit',
                }}
              >
                <option value="view">보기 전용</option>
                <option value="comment">댓글 허용</option>
              </select>
            </div>
            <div style={{ flex: 1 }}>
              <label style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                만료
              </label>
              <select
                value={expiry ?? 0}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setExpiry(v === 0 ? undefined : v);
                }}
                style={{
                  width: '100%', padding: '6px 8px', borderRadius: '6px',
                  border: '1px solid var(--border-subtle, var(--main-border))',
                  background: 'var(--e1)', color: 'var(--text-primary)',
                  fontSize: '13px', fontFamily: 'inherit',
                }}
              >
                <option value={7}>7일</option>
                <option value={30}>30일</option>
                <option value={90}>90일</option>
                <option value={0}>무제한</option>
              </select>
            </div>
          </div>
          <button
            type="button"
            onClick={() => createMutation.mutate()}
            disabled={createMutation.isPending}
            style={{
              width: '100%', padding: '8px', borderRadius: '6px',
              background: 'var(--accent)', color: '#fff',
              border: 'none', fontSize: '13px', fontWeight: 500,
              cursor: createMutation.isPending ? 'not-allowed' : 'pointer',
              opacity: createMutation.isPending ? 0.6 : 1,
              fontFamily: 'inherit',
              transition: 'opacity 0.15s',
            }}
          >
            {createMutation.isPending ? '생성 중...' : '링크 생성'}
          </button>
        </div>

        {/* Active links list */}
        {activeLinks.length > 0 && (
          <div>
            <p style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '8px' }}>
              활성 링크 ({activeLinks.length})
            </p>
            <div style={{ display: 'flex', flexDirection: 'column' as const, gap: '8px' }}>
              {activeLinks.map((link) => {
                const isExpired = link.expires_at && new Date(link.expires_at) < new Date();
                return (
                  <div
                    key={link.id}
                    style={{
                      display: 'flex', alignItems: 'center', gap: '8px',
                      padding: '10px 12px', borderRadius: '8px',
                      background: 'var(--e2)',
                      opacity: isExpired ? 0.5 : 1,
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{
                        fontSize: '12px', color: 'var(--text-primary)',
                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' as const,
                      }}>
                        {link.url}
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                        {link.permission === 'view' ? '보기' : '댓글'}
                        {link.expires_at && (
                          <span>
                            {' / '}
                            {isExpired ? '만료됨' : `${new Date(link.expires_at).toLocaleDateString('ko-KR')} 까지`}
                          </span>
                        )}
                        {!link.expires_at && ' / 무제한'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(link)}
                      style={{
                        flexShrink: 0, padding: '4px 10px', borderRadius: '4px',
                        border: '1px solid var(--border-subtle, var(--main-border))',
                        background: 'var(--e1)', color: 'var(--text-secondary)',
                        fontSize: '11px', cursor: 'pointer', fontFamily: 'inherit',
                        transition: 'background 0.15s',
                      }}
                    >
                      {copiedId === link.id ? '복사됨' : '복사'}
                    </button>
                    <button
                      type="button"
                      onClick={() => revokeMutation.mutate(link.id)}
                      disabled={revokeMutation.isPending}
                      style={{
                        flexShrink: 0, padding: '4px 10px', borderRadius: '4px',
                        border: 'none',
                        background: 'var(--red-subtle)', color: 'var(--red)',
                        fontSize: '11px', cursor: 'pointer', fontFamily: 'inherit',
                        transition: 'background 0.15s',
                      }}
                    >
                      철회
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeLinks.length === 0 && !linksQuery.isLoading && (
          <p style={{ fontSize: '13px', color: 'var(--text-muted)', textAlign: 'center' as const, padding: '12px 0' }}>
            활성 공유 링크가 없습니다
          </p>
        )}
      </div>
    </div>
  );
}

function ExportSideCard({ onCopy, onDownload }: { onCopy: () => void; onDownload: () => void }): JSX.Element {
  const [copied, setCopied] = useState(false);
  const btnStyle: React.CSSProperties = {
    flex: 1,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '5px',
    border: 'none',
    borderRadius: '8px',
    height: '30px',
    background: 'var(--e2)',
    color: 'var(--text-secondary)',
    fontSize: '11.5px',
    fontWeight: 500,
    fontFamily: 'inherit',
    cursor: 'pointer',
    transition: 'background 0.1s, color 0.1s',
    whiteSpace: 'nowrap' as const,
  };

  const handleCopy = (): void => {
    onCopy();
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div style={{ ...cardStyle, padding: '20px' }}>
      <p style={sideTitleStyle}>내보내기</p>
      <div style={{ display: 'flex', gap: '6px', marginTop: '2px' }}>
        <button
          type="button"
          style={{ ...btnStyle, ...(copied ? { background: 'var(--green-subtle)', color: 'var(--green)' } : {}) }}
          onClick={handleCopy}
          onMouseEnter={(e) => { if (!copied) (e.currentTarget as HTMLElement).style.background = 'var(--e3)'; }}
          onMouseLeave={(e) => { if (!copied) (e.currentTarget as HTMLElement).style.background = 'var(--e2)'; }}
        >
          <svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M3 12h10M8 3v7M5 7l3 3 3-3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {copied ? '복사됨' : '복사'}
        </button>
        <button
          type="button"
          style={btnStyle}
          onClick={onDownload}
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = 'var(--e3)'; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = 'var(--e2)'; }}
        >
          Markdown
        </button>
        <button
          type="button"
          style={btnStyle}
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = 'var(--e3)'; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = 'var(--e2)'; }}
        >
          PDF
        </button>
      </div>
    </div>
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
  const [activeTab, setActiveTab] = useState<TabId>('transcript');
  const [editableTitle, setEditableTitle] = useState('');
  const [shareModalOpen, setShareModalOpen] = useState(false);

  // realtime transcription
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

  const speakersQuery = useQuery({
    queryKey: ['meeting-speakers', meetingId],
    queryFn: () => api.meetings.getSpeakers(meetingId!),
    enabled: !!meetingId && meetingQuery.data?.status === 'ready',
  });

  const speakerRenameMutation = useMutation({
    mutationFn: ({ speakerId, displayName }: { speakerId: string; displayName: string }) =>
      api.meetings.updateSpeaker(meetingId!, speakerId, { display_name: displayName }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['meeting-speakers', meetingId] });
      void queryClient.invalidateQueries({ queryKey: ['meeting', meetingId] });
      // Refetch transcript so speaker_label updates
      void api.meetings.getTranscript(meetingId!).then((res) => {
        if (res?.segments) setTranscript(res.segments);
      });
    },
  });

  const editTranscriptMutation = useMutation({
    mutationFn: (segments: Array<{ id: string; text: string }>) =>
      api.meetings.editTranscript(meetingId!, segments),
    onSuccess: (data) => {
      if (data?.segments) setTranscript(data.segments);
      void queryClient.invalidateQueries({ queryKey: ['meeting', meetingId] });
      void queryClient.invalidateQueries({ queryKey: ['meeting-summary', meetingId] });
    },
  });

  const meeting = meetingQuery.data;
  const summaryData = summaryQuery.data?.data ?? null;
  const speakers = speakersQuery.data ?? [];

  // sync language + title from meeting data on first load
  useEffect(() => {
    if (meeting) {
      setLanguage(meeting.language);
      setEditableTitle(meeting.title);
    }
  }, [meeting]);

  // update language on server when toggled
  const langMutation = useMutation({
    mutationFn: (lang: MeetingLanguage) => api.meetings.update(meetingId!, { language: lang }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['meeting', meetingId] }),
  });

  // title mutation
  const titleMutation = useMutation({
    mutationFn: (title: string) => api.meetings.update(meetingId!, { title }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['meeting', meetingId] }),
  });

  const handleLangChange = (lang: MeetingLanguage): void => {
    setLanguage(lang);
    langMutation.mutate(lang);
  };

  const handleTitleBlur = (): void => {
    const trimmed = editableTitle.trim();
    if (trimmed && trimmed !== meeting?.title) {
      titleMutation.mutate(trimmed);
    }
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
        const presigned = await api.audio.requestUploadUrl({
          meeting_id: meetingId,
          content_type: contentType,
          size_bytes: blob.size,
        });
        await api.audio.proxyUpload(presigned.audio_asset_id, blob, contentType);
        setPhase('enqueued');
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

  if (!meetingId) {
    return (
      <AppLayout>
        <div className="flex flex-1 items-center justify-center">
          <p style={{ color: 'var(--text-muted)' }}>미팅 ID가 없습니다</p>
        </div>
      </AppLayout>
    );
  }

  const dateStr = meeting ? new Date(meeting.created_at).toISOString().slice(0, 10) : '';

  return (
    <AppLayout>
      <div className="flex flex-1 flex-col overflow-hidden">

        {/* ── PAGE HEAD ── */}
        <div style={{ padding: '28px 36px 0', flexShrink: 0 }}>
          {/* Breadcrumb row */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: '8px',
            fontSize: '11.5px', color: 'var(--text-muted)', width: '100%',
          }}>
            <span>미팅</span>
            <ChevronRightIcon />
            <span>{dateStr}</span>
            {meeting && (
              <span style={{ marginLeft: '8px' }}>
                <StatePill status={meeting.status} />
              </span>
            )}
            <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <button
                type="button"
                onClick={() => setShareModalOpen(true)}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: '5px',
                  padding: '4px 10px', borderRadius: '6px',
                  border: '1px solid var(--border-subtle, var(--main-border))',
                  background: 'var(--e2)', color: 'var(--text-secondary)',
                  fontSize: '11.5px', fontWeight: 500, cursor: 'pointer',
                  fontFamily: 'inherit', transition: 'background 0.15s, color 0.15s',
                }}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLElement).style.background = 'var(--e3)';
                  (e.currentTarget as HTMLElement).style.color = 'var(--text-primary)';
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLElement).style.background = 'var(--e2)';
                  (e.currentTarget as HTMLElement).style.color = 'var(--text-secondary)';
                }}
              >
                <ShareIcon size={13} />
                공유
              </button>
              <LangToggle value={language} onChange={handleLangChange} />
            </div>
          </div>

          {/* Editable title */}
          {meetingQuery.isLoading ? (
            <div
              className="animate-pulse"
              style={{
                height: '28px', width: '240px', borderRadius: '8px',
                background: 'var(--e2)', marginTop: '6px',
              }}
            />
          ) : meeting ? (
            <input
              type="text"
              value={editableTitle}
              onChange={(e) => setEditableTitle(e.target.value)}
              onBlur={handleTitleBlur}
              onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
              aria-label="회의록 제목"
              style={{
                fontSize: '22px', fontWeight: 600, letterSpacing: '-0.04em',
                color: 'var(--text-primary)', background: 'transparent',
                border: 'none', outline: 'none', fontFamily: 'inherit',
                cursor: 'text', padding: 0, marginTop: '6px', width: '100%',
              }}
            />
          ) : meetingQuery.isError ? (
            <p style={{ color: 'var(--red)', fontSize: '14px', marginTop: '6px' }}>
              미팅을 불러오지 못했습니다
            </p>
          ) : null}
        </div>

        {/* ── TAB BAR ── */}
        <div style={{
          display: 'flex', alignItems: 'flex-end', gap: 0,
          padding: '20px 36px 0',
          borderBottom: '1px solid var(--border-subtle, var(--main-border))',
          flexShrink: 0,
        }}>
          {(['transcript', 'summary', 'actions', 'chat'] as TabId[]).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              style={{
                display: 'flex', alignItems: 'center', gap: '6px',
                padding: '8px 14px', fontSize: '13px', fontWeight: 500,
                color: activeTab === tab ? 'var(--text-primary)' : 'var(--text-muted)',
                cursor: 'pointer', border: 'none', background: 'none',
                fontFamily: 'inherit',
                borderBottom: activeTab === tab ? '2px solid var(--accent)' : '2px solid transparent',
                marginBottom: '-1px', whiteSpace: 'nowrap' as const,
                transition: 'color 0.1s, border-color 0.1s',
              }}
            >
              {TAB_LABELS[tab]}
            </button>
          ))}
        </div>

        {/* ── CONTENT SCROLL ── */}
        <div style={{
          flex: 1, overflowY: 'auto' as const,
          padding: '28px 36px 40px',
          scrollbarWidth: 'thin' as const,
          scrollbarColor: 'var(--border-subtle, var(--main-border)) transparent',
        }}>
          <div
            className="content-grid-responsive"
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 300px',
              gap: '20px',
              maxWidth: '1080px',
            }}
          >
            {/* ── LEFT COLUMN ── */}
            <div style={{ display: 'flex', flexDirection: 'column' as const, gap: '16px' }}>

              {/* Recording card */}
              <div style={{
                ...cardStyle,
                boxShadow: recording
                  ? 'var(--shadow-card), 0 0 0 1px var(--accent), 0 0 24px var(--accent-glow)'
                  : 'var(--shadow-card)',
                transition: 'box-shadow 0.3s ease',
              }}>
                <div style={cardBodyStyle}>
                  <p style={cardLabelStyle}>오디오 입력</p>

                  <p style={{ fontSize: '13px', lineHeight: 1.6, color: 'var(--text-secondary)', marginBottom: '20px' }}>
                    말하는 즉시 실시간으로 전사됩니다. 배경 소음은 자동으로 무시됩니다.
                  </p>

                  {/* Waveform */}
                  {recording && (
                    <div style={{
                      display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
                      gap: '3px', height: '48px', marginBottom: '20px',
                    }}>
                      {Array.from({ length: 28 }, (_, i) => {
                        const mult = 0.3 + ((i * 7 + 3) % 10) / 14;
                        const h = Math.max(0.06, volume * mult);
                        return (
                          <div
                            key={i}
                            style={{
                              width: '3px', borderRadius: '99px',
                              height: `${Math.round(h * 100)}%`,
                              background: sessionReady ? 'var(--accent)' : 'var(--text-muted)',
                              opacity: 0.7,
                              transition: 'height 80ms ease-out',
                            }}
                          />
                        );
                      })}
                    </div>
                  )}

                  {/* Controls */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    {/* Idle: start button */}
                    {!recording && !connecting && (
                      <button
                        type="button"
                        onClick={() => { void startRecording(); }}
                        disabled={isProcessing || phase === 'completed'}
                        style={{
                          display: 'inline-flex', alignItems: 'center', gap: '7px',
                          border: 'none', borderRadius: '10px', height: '38px',
                          padding: '0 18px', fontSize: '13px', fontWeight: 500,
                          fontFamily: 'inherit', cursor: 'pointer',
                          background: 'var(--accent)', color: '#fff',
                          boxShadow: '0 2px 12px var(--accent-glow)',
                          transition: 'opacity 0.12s, transform 0.08s',
                          opacity: (isProcessing || phase === 'completed') ? 0.4 : 1,
                        }}
                      >
                        <MicIcon size={14} />
                        녹음 시작
                      </button>
                    )}

                    {/* Connecting spinner */}
                    {connecting && (
                      <button
                        type="button"
                        disabled
                        style={{
                          display: 'inline-flex', alignItems: 'center', gap: '7px',
                          border: 'none', borderRadius: '10px', height: '38px',
                          padding: '0 18px', fontSize: '13px', fontWeight: 500,
                          fontFamily: 'inherit',
                          background: 'var(--accent)', color: '#fff', opacity: 0.6,
                        }}
                      >
                        <svg className="animate-spin" width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                          <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" strokeOpacity="0.3" />
                          <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                        </svg>
                        연결 중...
                      </button>
                    )}

                    {/* Recording: stop button */}
                    {recording && (
                      <button
                        type="button"
                        onClick={stopRecording}
                        style={{
                          display: 'inline-flex', alignItems: 'center', gap: '7px',
                          border: 'none', borderRadius: '10px', height: '38px',
                          padding: '0 18px', fontSize: '13px', fontWeight: 500,
                          fontFamily: 'inherit', cursor: 'pointer',
                          background: 'var(--e3)', color: 'var(--red)',
                          transition: 'opacity 0.12s',
                        }}
                      >
                        <svg width="9" height="9" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
                          <rect x="1.5" y="1.5" width="9" height="9" rx="2" />
                        </svg>
                        중지
                      </button>
                    )}

                    {/* Timer + session status */}
                    {recording && (
                      <>
                        <span style={{
                          fontSize: '15px', fontWeight: 600,
                          fontVariantNumeric: 'tabular-nums',
                          letterSpacing: '0.02em', color: 'var(--text-primary)',
                        }}>
                          {formatDuration(recordingMs)}
                        </span>
                        <div style={{
                          display: 'flex', alignItems: 'center', gap: '6px',
                          fontSize: '12px', color: 'var(--green)', fontWeight: 500,
                        }}>
                          <span style={{
                            width: '7px', height: '7px', borderRadius: '50%',
                            background: 'var(--green)',
                            animation: 'pulse-live 1.4s ease-in-out infinite',
                          }} />
                          전사 중
                        </div>
                      </>
                    )}

                    {connecting && !recording && (
                      <span style={{
                        fontSize: '12px', color: 'var(--amber)', fontWeight: 500,
                      }}>
                        세션 준비 중...
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Upload card */}
              <div style={cardStyle}>
                <div style={cardBodyStyle}>
                  <p style={cardLabelStyle}>파일로 업로드</p>

                  <div style={{ display: 'flex', flexDirection: 'column' as const, gap: '10px' }}>
                    {/* Drop zone */}
                    <div
                      onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                      onDragLeave={() => setDragOver(false)}
                      onDrop={handleDrop}
                      onClick={() => fileRef.current?.click()}
                      style={{
                        border: `1.5px dashed ${dragOver ? 'var(--accent)' : 'var(--border-subtle, var(--main-border))'}`,
                        borderRadius: '12px', padding: '36px 24px',
                        display: 'flex', flexDirection: 'column' as const,
                        alignItems: 'center', gap: '10px', textAlign: 'center' as const,
                        cursor: 'pointer',
                        transition: 'background 0.15s, border-color 0.15s',
                        background: dragOver ? 'var(--accent-subtle)' : 'transparent',
                      }}
                    >
                      <div style={{
                        width: '44px', height: '44px', borderRadius: '12px',
                        background: dragOver ? 'var(--accent)' : 'var(--e3)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        color: dragOver ? '#fff' : 'var(--text-secondary)',
                        transition: 'background 0.15s, color 0.15s',
                      }}>
                        <UploadIcon size={20} />
                      </div>
                      <p style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-primary)' }}>
                        {selectedFile ? selectedFile.name : '드래그하거나 클릭해 파일 선택'}
                      </p>
                      <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                        {selectedFile
                          ? `${(selectedFile.size / 1024 / 1024).toFixed(1)} MB`
                          : 'WebM · WAV · MP3 · M4A — 최대 500MB'}
                      </p>
                      <input
                        ref={fileRef}
                        type="file"
                        accept="audio/*"
                        className="sr-only"
                        onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                      />
                    </div>

                    {/* Upload button */}
                    <button
                      type="button"
                      onClick={handleFileUpload}
                      disabled={isProcessing || (!selectedFile && !fileRef.current?.files?.[0])}
                      style={{
                        width: '100%', display: 'inline-flex',
                        alignItems: 'center', justifyContent: 'center', gap: '8px',
                        border: 'none', borderRadius: '10px', height: '40px',
                        background: 'var(--e2)', color: 'var(--text-secondary)',
                        fontSize: '13px', fontWeight: 500, fontFamily: 'inherit',
                        cursor: 'pointer',
                        transition: 'background 0.12s, color 0.12s',
                        opacity: (isProcessing || (!selectedFile && !fileRef.current?.files?.[0])) ? 0.4 : 1,
                      }}
                      onMouseEnter={(e) => {
                        if (!isProcessing) (e.currentTarget as HTMLElement).style.background = 'var(--e3)';
                      }}
                      onMouseLeave={(e) => {
                        (e.currentTarget as HTMLElement).style.background = 'var(--e2)';
                      }}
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
                          업로드 &amp; 전사 시작
                        </>
                      )}
                    </button>

                    {/* Progress */}
                    {phase !== 'idle' && phase !== 'recording' && (
                      <ProgressSection phase={phase} progress={progress} />
                    )}

                    {/* Error */}
                    {error && (
                      <div style={{
                        background: 'var(--red-subtle)', borderRadius: '12px',
                        padding: '16px 18px', display: 'flex', gap: '10px',
                        alignItems: 'flex-start', fontSize: '13px', lineHeight: 1.55,
                        color: 'var(--red)',
                      }}>
                        <svg width="15" height="15" viewBox="0 0 16 16" fill="none" style={{ flexShrink: 0, marginTop: '1px' }} aria-hidden="true">
                          <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.3" />
                          <path d="M8 5v3M8 10.5h.01" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
                        </svg>
                        <span>{error}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Realtime transcript card (live during recording) */}
              {(recording || connecting || rt.sentences.length > 0 || rt.partial) && (
                <div style={cardStyle}>
                  <div style={cardBodyStyle}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
                      {(recording || connecting) && (
                        <span style={{
                          width: '7px', height: '7px', borderRadius: '50%',
                          background: sessionReady ? 'var(--green)' : 'var(--amber)',
                          animation: 'pulse-live 1.4s ease-in-out infinite',
                        }} />
                      )}
                      <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                        {connecting && !recording ? '서버 연결 중...' :
                          recording && !sessionReady ? 'OpenAI 세션 준비 중...' :
                          recording && sessionReady ? '실시간 전사 중' :
                          '전사 완료'}
                      </span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column' as const, maxHeight: '384px', overflowY: 'auto' as const }}>
                      {rt.sentences.map((sentence, idx) => (
                        <div key={idx} style={{
                          padding: '12px 0',
                          borderBottom: idx < rt.sentences.length - 1 ? '1px solid var(--border-subtle, var(--main-border))' : 'none',
                        }}>
                          <p style={{ fontSize: '14.5px', lineHeight: 1.75, color: 'var(--text-primary)', wordBreak: 'keep-all' as const }}>
                            {sentence}
                          </p>
                        </div>
                      ))}
                      {rt.partial && (
                        <p style={{
                          fontSize: '14px', lineHeight: 1.75, color: 'var(--text-muted)',
                          fontStyle: 'italic', padding: '12px 0',
                        }}>
                          {rt.partial}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Realtime error */}
              {rt.error && (
                <div style={{
                  background: 'var(--red-subtle)', borderRadius: '12px',
                  padding: '16px 18px', display: 'flex', gap: '10px',
                  alignItems: 'flex-start', fontSize: '13px', lineHeight: 1.55,
                  color: 'var(--red)',
                }}>
                  <svg width="15" height="15" viewBox="0 0 16 16" fill="none" style={{ flexShrink: 0, marginTop: '1px' }} aria-hidden="true">
                    <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.3" />
                    <path d="M8 5v3M8 10.5h.01" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
                  </svg>
                  <span>{rt.error}</span>
                </div>
              )}

              {/* Batch upload transcript (completed segments) */}
              {phase === 'completed' && transcript.length > 0 && (
                <div style={cardStyle}>
                  <div style={cardBodyStyle}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
                      <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--green)' }}>
                        전사 완료
                      </span>
                      <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                        {`· ${transcript.length}개 세그먼트`}
                      </span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column' as const }}>
                      {transcript.map((seg, idx) => {
                        const prevSeg = idx > 0 ? transcript[idx - 1] : null;
                        const showSpeaker =
                          !!seg.speaker_label &&
                          seg.speaker_label !== prevSeg?.speaker_label;
                        return (
                          <div key={idx} style={{
                            display: 'flex', gap: '16px', padding: '12px 0',
                            borderBottom: idx < transcript.length - 1
                              ? '1px solid var(--border-subtle, var(--main-border))'
                              : 'none',
                          }}>
                            <span style={{
                              fontSize: '10px', fontVariantNumeric: 'tabular-nums',
                              color: 'var(--text-muted)', minWidth: '32px',
                              paddingTop: '3px', flexShrink: 0, lineHeight: 1.75,
                            }}>
                              {formatMs(seg.start_ms)}
                            </span>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              {showSpeaker && (
                                <SpeakerLabel
                                  label={seg.speaker_label ?? ''}
                                  speakerId={seg.speaker_id}
                                  speakers={speakers}
                                  onRename={(speakerId, displayName) => {
                                    speakerRenameMutation.mutate({ speakerId, displayName });
                                  }}
                                />
                              )}
                              <SegmentText
                                segment={seg}
                                isSaving={editTranscriptMutation.isPending}
                                onSave={(id, text) => {
                                  editTranscriptMutation.mutate([{ id, text }]);
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Meeting summary (loading state) — shown in left column as loading indicator */}
              {meeting?.status === 'ready' && !summaryData && (summaryQuery.isLoading || summaryQuery.data?.data === null) && (
                <div style={cardStyle}>
                  <div style={{ ...cardBodyStyle, display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <svg className="animate-spin flex-shrink-0" width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" strokeOpacity="0.3" />
                      <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                    <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                      회의록 생성 중...
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* ── RIGHT COLUMN ── */}
            <div style={{ display: 'flex', flexDirection: 'column' as const, gap: '16px' }}>
              {/* Info card */}
              {meeting && <InfoSideCard meeting={meeting} />}

              {/* Summary card */}
              {summaryData && <SummarySideCard summary={summaryData} />}

              {/* Actions card */}
              {summaryData && summaryData.action_items.length > 0 && (
                <ActionsSideCard items={summaryData.action_items} summaryId={summaryData.id} />
              )}

              {/* Export card */}
              <ExportSideCard
                onCopy={() => {
                  if (!meeting) return;
                  const md = formatMeetingAsMarkdown(meeting, summaryData, transcript);
                  void copyToClipboard(md);
                }}
                onDownload={() => {
                  if (!meeting) return;
                  const md = formatMeetingAsMarkdown(meeting, summaryData, transcript);
                  const filename = `${meeting.title.replace(/[^a-zA-Z0-9가-힣\s-]/g, '').trim() || 'meeting'}.md`;
                  downloadAsFile(md, filename);
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Share modal */}
      {meetingId && (
        <ShareModal
          meetingId={meetingId}
          open={shareModalOpen}
          onClose={() => setShareModalOpen(false)}
        />
      )}
    </AppLayout>
  );
}

export default MeetingDetailPage;
