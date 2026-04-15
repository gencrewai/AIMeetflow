import { useEffect, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import type { AudioMime, MeetingLanguage } from '@meetflow/shared-types';
import { api, ApiError } from '../lib/api';

const MAX_CONCURRENT = 2;
const MEETINGS_QUERY_KEY = ['meetings'] as const;

const ACCEPTED_MIME_BY_EXT: Record<string, AudioMime> = {
  webm: 'audio/webm',
  wav: 'audio/wav',
  mp3: 'audio/mpeg',
  mpeg: 'audio/mpeg',
  m4a: 'audio/m4a',
};

type FileStatus = 'pending' | 'uploading' | 'transcribing' | 'done' | 'error';

interface FileEntry {
  id: string;
  file: File;
  mime: AudioMime;
  status: FileStatus;
  error?: string;
}

interface UploadDialogProps {
  open: boolean;
  onClose: () => void;
}

function inferMime(file: File): AudioMime | null {
  if (file.type && file.type in ACCEPTED_MIME_BY_EXT) {
    // file.type already a valid full mime
  }
  // Use full file.type if it's an accepted audio mime
  const accepted: AudioMime[] = ['audio/webm', 'audio/wav', 'audio/mp3', 'audio/mpeg', 'audio/m4a', 'audio/x-m4a'];
  if (accepted.includes(file.type as AudioMime)) {
    return file.type as AudioMime;
  }
  // Fallback: extension
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  return ACCEPTED_MIME_BY_EXT[ext] ?? null;
}

function defaultMeetingTitle(file: File): string {
  // Strip extension; cap at 200 chars
  const base = file.name.replace(/\.[^.]+$/, '');
  return base.slice(0, 200) || 'Untitled meeting';
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

/**
 * Modal dialog for multi-file audio upload.
 *
 * Flow:
 *   1. User selects/drops one or more audio files
 *   2. Click "업로드 시작": create a single Meeting (title = first file's name)
 *   3. Upload all files to the same meetingId, max 2 concurrent
 *   4. Navigate to /meetings/:id when all complete
 *
 * Per design plan: 1 Meeting : N AudioAssets : 1 shared Summary.
 */
export function UploadDialog({ open, onClose }: UploadDialogProps): JSX.Element | null {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [files, setFiles] = useState<FileEntry[]>([]);
  const [language, setLanguage] = useState<MeetingLanguage>('ko');
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Reset state when dialog closes
  useEffect(() => {
    if (!open) {
      setFiles([]);
      setIsDragging(false);
      setIsUploading(false);
      setGlobalError(null);
    }
  }, [open]);

  // ESC to close (only when not uploading)
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !isUploading) onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, isUploading, onClose]);

  const addFiles = useCallback((incoming: FileList | File[]): void => {
    const arr = Array.from(incoming);
    const next: FileEntry[] = [];
    for (const f of arr) {
      const mime = inferMime(f);
      if (!mime) continue; // silently skip non-audio
      next.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file: f,
        mime,
        status: 'pending',
      });
    }
    setFiles((prev) => [...prev, ...next]);
  }, []);

  const removeFile = (id: string): void => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const updateFile = (id: string, patch: Partial<FileEntry>): void => {
    setFiles((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>): void => {
    e.preventDefault();
    setIsDragging(false);
    if (isUploading) return;
    if (e.dataTransfer.files?.length) {
      addFiles(e.dataTransfer.files);
    }
  };

  const handleSelectClick = (): void => {
    fileInputRef.current?.click();
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>): void => {
    if (e.target.files?.length) addFiles(e.target.files);
    // Allow re-selecting the same file
    e.target.value = '';
  };

  /**
   * Upload one file: requestUploadUrl → proxyUpload → startTranscribe.
   * Updates entry status as it progresses.
   */
  const uploadOne = useCallback(
    async (entry: FileEntry, meetingId: string): Promise<void> => {
      try {
        updateFile(entry.id, { status: 'uploading' });
        const presigned = await api.audio.requestUploadUrl({
          meeting_id: meetingId,
          content_type: entry.mime,
          size_bytes: entry.file.size,
        });
        await api.audio.proxyUpload(presigned.audio_asset_id, entry.file, entry.mime);
        updateFile(entry.id, { status: 'transcribing' });
        await api.audio.startTranscribe(presigned.audio_asset_id);
        updateFile(entry.id, { status: 'done' });
      } catch (err) {
        const msg =
          err instanceof ApiError ? err.message : err instanceof Error ? err.message : 'upload failed';
        updateFile(entry.id, { status: 'error', error: msg });
      }
    },
    [],
  );

  /**
   * Run uploads with bounded concurrency (max 2 in flight).
   */
  const runUploads = async (entries: FileEntry[], meetingId: string): Promise<void> => {
    const queue = [...entries];
    const inFlight: Promise<void>[] = [];
    while (queue.length > 0 || inFlight.length > 0) {
      while (inFlight.length < MAX_CONCURRENT && queue.length > 0) {
        const next = queue.shift();
        if (!next) break;
        const p = uploadOne(next, meetingId).finally(() => {
          const idx = inFlight.indexOf(p);
          if (idx >= 0) inFlight.splice(idx, 1);
        });
        inFlight.push(p);
      }
      if (inFlight.length > 0) {
        await Promise.race(inFlight);
      }
    }
  };

  const handleStart = async (): Promise<void> => {
    if (files.length === 0 || isUploading) return;
    setGlobalError(null);
    setIsUploading(true);
    try {
      const title = defaultMeetingTitle(files[0].file);
      const meeting = await api.meetings.create({ title, language });
      await runUploads(files, meeting.id);
      void queryClient.invalidateQueries({ queryKey: MEETINGS_QUERY_KEY });
      // Always navigate, even if some files errored — user can retry from the detail page
      navigate(`/meetings/${meeting.id}`);
      onClose();
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : err instanceof Error ? err.message : 'failed to create meeting';
      setGlobalError(msg);
      setIsUploading(false);
    }
  };

  if (!open) return null;

  const allDone = files.length > 0 && files.every((f) => f.status === 'done' || f.status === 'error');
  const canStart = files.length > 0 && !isUploading;

  const dialog = (
    <div
      role="presentation"
      onClick={isUploading ? undefined : onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        background: 'rgba(0,0,0,0.5)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="upload-dialog-title"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 560,
          background: 'var(--e2)',
          color: 'var(--text-hi)',
          borderRadius: 'var(--radius)',
          boxShadow: 'var(--shadow-float)',
          border: '1px solid var(--border)',
          display: 'flex',
          flexDirection: 'column',
          maxHeight: 'calc(100vh - 48px)',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '18px 20px 14px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <h2 id="upload-dialog-title" style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>
              새 회의 — 오디오 업로드
            </h2>
            <p style={{ fontSize: 12, color: 'var(--text-mid)', marginTop: 4 }}>
              여러 파일을 업로드하면 각각 전사된 후 회의록 1개로 합쳐집니다
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isUploading}
            aria-label="닫기"
            style={{
              border: 'none',
              background: 'transparent',
              color: 'var(--text-mid)',
              cursor: isUploading ? 'not-allowed' : 'pointer',
              padding: 4,
              opacity: isUploading ? 0.5 : 1,
            }}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div style={{ padding: 20, overflowY: 'auto', flex: 1 }}>
          {/* Drop zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (!isUploading) setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={isUploading ? undefined : handleSelectClick}
            role="button"
            tabIndex={isUploading ? -1 : 0}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && !isUploading) handleSelectClick();
            }}
            style={{
              border: `1.5px dashed ${isDragging ? 'var(--accent)' : 'var(--border)'}`,
              background: isDragging ? 'var(--accent-subtle)' : 'var(--e1)',
              borderRadius: 'var(--radius)',
              padding: '28px 20px',
              textAlign: 'center',
              cursor: isUploading ? 'not-allowed' : 'pointer',
              transition: 'border-color 0.12s, background 0.12s',
            }}
          >
            <svg
              width="32"
              height="32"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              style={{ color: 'var(--text-mid)', margin: '0 auto 8px', display: 'block' }}
            >
              <path
                d="M12 16V4M6 10l6-6 6 6M4 20h16"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-hi)' }}>
              파일을 드래그하거나 클릭해서 선택
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-mid)', marginTop: 4 }}>
              webm · wav · mp3 · m4a · 최대 500MB · 다중 선택 가능
            </div>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="audio/*,.webm,.wav,.mp3,.m4a"
              onChange={handleFileInputChange}
              style={{ display: 'none' }}
            />
          </div>

          {/* Language picker (applies to entire meeting) */}
          <div style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 10 }}>
            <label htmlFor="upload-lang" style={{ fontSize: 12, color: 'var(--text-mid)' }}>
              언어
            </label>
            <select
              id="upload-lang"
              value={language}
              onChange={(e) => setLanguage(e.target.value as MeetingLanguage)}
              disabled={isUploading}
              style={{
                background: 'var(--e1)',
                border: '1px solid var(--border)',
                color: 'var(--text-hi)',
                borderRadius: 8,
                padding: '4px 8px',
                fontSize: 12,
              }}
            >
              <option value="ko">한국어</option>
              <option value="en">English</option>
            </select>
          </div>

          {/* File list */}
          {files.length > 0 && (
            <ul style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 8, listStyle: 'none', padding: 0 }}>
              {files.map((f) => (
                <li
                  key={f.id}
                  style={{
                    background: 'var(--e1)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 10,
                    padding: '10px 12px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                  }}
                >
                  <FileStatusIcon status={f.status} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 13,
                        color: 'var(--text-hi)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {f.file.name}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-mid)', marginTop: 2 }}>
                      {formatBytes(f.file.size)} · {fileStatusLabel(f.status)}
                      {f.error ? ` — ${f.error}` : ''}
                    </div>
                  </div>
                  {!isUploading && (
                    <button
                      type="button"
                      onClick={() => removeFile(f.id)}
                      aria-label="파일 제거"
                      style={{
                        border: 'none',
                        background: 'transparent',
                        color: 'var(--text-lo)',
                        cursor: 'pointer',
                        padding: 4,
                      }}
                    >
                      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                        <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                      </svg>
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}

          {globalError && (
            <div
              role="alert"
              style={{
                marginTop: 12,
                padding: '8px 12px',
                background: 'var(--red-subtle)',
                color: 'var(--red)',
                borderRadius: 8,
                fontSize: 12,
              }}
            >
              {globalError}
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '14px 20px',
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: 8,
          }}
        >
          <button
            type="button"
            onClick={onClose}
            disabled={isUploading}
            style={{
              padding: '8px 14px',
              fontSize: 13,
              background: 'transparent',
              color: 'var(--text-mid)',
              border: '1px solid var(--border)',
              borderRadius: 10,
              cursor: isUploading ? 'not-allowed' : 'pointer',
              opacity: isUploading ? 0.5 : 1,
            }}
          >
            취소
          </button>
          <button
            type="button"
            onClick={() => void handleStart()}
            disabled={!canStart}
            style={{
              padding: '8px 16px',
              fontSize: 13,
              fontWeight: 500,
              background: canStart ? 'var(--accent)' : 'var(--e3)',
              color: canStart ? '#fff' : 'var(--text-lo)',
              border: 'none',
              borderRadius: 10,
              cursor: canStart ? 'pointer' : 'not-allowed',
              boxShadow: canStart ? `0 0 0 4px var(--accent-glow)` : undefined,
              transition: 'background 0.12s',
            }}
          >
            {isUploading ? (allDone ? '이동 중…' : '업로드 중…') : `업로드 시작 (${files.length})`}
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(dialog, document.body);
}

function fileStatusLabel(s: FileStatus): string {
  switch (s) {
    case 'pending':
      return '대기 중';
    case 'uploading':
      return '업로드 중';
    case 'transcribing':
      return '전사 시작됨';
    case 'done':
      return '완료';
    case 'error':
      return '실패';
  }
}

function FileStatusIcon({ status }: { status: FileStatus }): JSX.Element {
  const color =
    status === 'done'
      ? 'var(--green)'
      : status === 'error'
        ? 'var(--red)'
        : status === 'uploading' || status === 'transcribing'
          ? 'var(--text-mid)'
          : 'var(--text-lo)';
  return (
    <div
      aria-hidden="true"
      style={{
        width: 24,
        height: 24,
        borderRadius: 6,
        background: 'var(--e2)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color,
        flexShrink: 0,
      }}
    >
      {status === 'done' ? (
        <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
          <path d="M3 8l3.5 3.5L13 5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : status === 'error' ? (
        <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
          <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      ) : status === 'uploading' || status === 'transcribing' ? (
        <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
          <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.5" opacity="0.3" />
          <path d="M8 2a6 6 0 0 1 6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <animateTransform attributeName="transform" type="rotate" from="0 8 8" to="360 8 8" dur="1s" repeatCount="indefinite" />
          </path>
        </svg>
      ) : (
        <svg width="11" height="11" viewBox="0 0 16 16" fill="none">
          <path d="M8 2v12M2 8h12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      )}
    </div>
  );
}
