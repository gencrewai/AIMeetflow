import { useCallback, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { AudioMime } from '@meetflow/shared-types';
import { api, ApiError } from '../lib/api';
import { queryKeys } from '../lib/queryKeys';

const MAX_CONCURRENT = 2;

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

interface InlineUploadProps {
  meetingId: string;
  /** Called after each file finishes (any terminal status), to let the page refresh transcript/state. */
  onFileFinished?: () => void;
}

function inferMime(file: File): AudioMime | null {
  const accepted: AudioMime[] = ['audio/webm', 'audio/wav', 'audio/mp3', 'audio/mpeg', 'audio/m4a', 'audio/x-m4a'];
  if (accepted.includes(file.type as AudioMime)) return file.type as AudioMime;
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  return ACCEPTED_MIME_BY_EXT[ext] ?? null;
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

/**
 * Inline (non-modal) upload zone for an existing Meeting. Drop or pick one or more
 * audio files; each is uploaded to the same meetingId and a transcribe job is
 * enqueued. Bounded concurrency = 2.
 *
 * Used as the secondary input on MeetingDetailPage (primary is in-page recording).
 * The page handles meeting creation; this component never creates a Meeting.
 */
export function InlineUpload({ meetingId, onFileFinished }: InlineUploadProps): JSX.Element {
  const queryClient = useQueryClient();
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const updateFile = (id: string, patch: Partial<FileEntry>): void => {
    setFiles((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  };

  const removeFile = (id: string): void => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const addFiles = useCallback((incoming: FileList | File[]): void => {
    const next: FileEntry[] = [];
    for (const f of Array.from(incoming)) {
      const mime = inferMime(f);
      if (!mime) continue; // silently skip non-audio
      next.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file: f,
        mime,
        status: 'pending',
      });
    }
    if (next.length > 0) setFiles((prev) => [...prev, ...next]);
  }, []);

  const uploadOne = useCallback(
    async (entry: FileEntry): Promise<void> => {
      // Three discrete stages — each failure is attributed to its stage so the
      // user sees *where* the upload broke (presign / transfer / transcribe)
      // rather than a generic "upload failed".
      const describe = (err: unknown): string => {
        if (err instanceof ApiError) {
          return err.code && err.code !== 'http_error' ? `${err.code}: ${err.message}` : err.message;
        }
        return err instanceof Error ? err.message : 'unknown error';
      };

      updateFile(entry.id, { status: 'uploading', error: undefined });

      // Stage 1 — request presigned upload URL / allocate asset row.
      let audioAssetId: string;
      try {
        const presigned = await api.audio.requestUploadUrl({
          meeting_id: meetingId,
          content_type: entry.mime,
          size_bytes: entry.file.size,
        });
        audioAssetId = presigned.audio_asset_id;
      } catch (err) {
        updateFile(entry.id, { status: 'error', error: `URL 발급 실패: ${describe(err)}` });
        onFileFinished?.();
        return;
      }

      // Stage 2 — transfer bytes to the API proxy.
      try {
        await api.audio.proxyUpload(audioAssetId, entry.file, entry.mime);
      } catch (err) {
        updateFile(entry.id, { status: 'error', error: `업로드 전송 실패: ${describe(err)}` });
        onFileFinished?.();
        return;
      }

      // Stage 3 — kick off the transcription job.
      updateFile(entry.id, { status: 'transcribing' });
      try {
        await api.audio.startTranscribe(audioAssetId);
      } catch (err) {
        updateFile(entry.id, { status: 'error', error: `전사 시작 실패: ${describe(err)}` });
        onFileFinished?.();
        return;
      }

      updateFile(entry.id, { status: 'done' });
      onFileFinished?.();
    },
    [meetingId, onFileFinished],
  );

  const runUploads = async (entries: FileEntry[]): Promise<void> => {
    const queue = [...entries];
    const inFlight: Promise<void>[] = [];
    while (queue.length > 0 || inFlight.length > 0) {
      while (inFlight.length < MAX_CONCURRENT && queue.length > 0) {
        const next = queue.shift();
        if (!next) break;
        const p = uploadOne(next).finally(() => {
          const idx = inFlight.indexOf(p);
          if (idx >= 0) inFlight.splice(idx, 1);
        });
        inFlight.push(p);
      }
      if (inFlight.length > 0) await Promise.race(inFlight);
    }
  };

  const handleStart = async (): Promise<void> => {
    const pending = files.filter((f) => f.status === 'pending');
    if (pending.length === 0 || isUploading) return;
    setIsUploading(true);
    try {
      await runUploads(pending);
      void queryClient.invalidateQueries({ queryKey: queryKeys.meetings.detail(meetingId) });
    } finally {
      setIsUploading(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>): void => {
    e.preventDefault();
    setIsDragging(false);
    if (isUploading) return;
    if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files);
  };

  const pendingCount = files.filter((f) => f.status === 'pending').length;

  return (
    <section
      className="rounded-xl p-5"
      style={{ background: 'var(--main-surface)', border: '1px solid var(--main-border)' }}
    >
      <div className="mb-3 flex items-center justify-between">
        <div>
          <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
            오디오 파일 업로드 <span style={{ color: 'var(--text-lo)', fontWeight: 400 }}>(선택)</span>
          </p>
          <p className="mt-1 text-xs" style={{ color: 'var(--text-mid)' }}>
            녹음 대신 또는 추가로 오디오 파일을 올릴 수 있습니다. 여러 파일은 동일 회의에 함께 처리됩니다.
          </p>
        </div>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!isUploading) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={isUploading ? undefined : () => fileInputRef.current?.click()}
        role="button"
        tabIndex={isUploading ? -1 : 0}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !isUploading) fileInputRef.current?.click();
        }}
        style={{
          border: `1.5px dashed ${isDragging ? 'var(--accent)' : 'var(--border)'}`,
          background: isDragging ? 'var(--accent-subtle)' : 'var(--e1)',
          borderRadius: 'var(--radius)',
          padding: '20px 16px',
          textAlign: 'center',
          cursor: isUploading ? 'not-allowed' : 'pointer',
          transition: 'border-color 0.12s, background 0.12s',
        }}
      >
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          style={{ color: 'var(--text-mid)', margin: '0 auto 6px', display: 'block' }}
        >
          <path
            d="M12 16V4M6 10l6-6 6 6M4 20h16"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <div style={{ fontSize: 12, color: 'var(--text-hi)' }}>
          파일을 드래그하거나 클릭해서 선택
        </div>
        <div style={{ fontSize: 11, color: 'var(--text-mid)', marginTop: 2 }}>
          webm · wav · mp3 · m4a · 다중 선택 가능
        </div>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="audio/*,.webm,.wav,.mp3,.m4a"
          onChange={(e) => {
            if (e.target.files?.length) addFiles(e.target.files);
            e.target.value = '';
          }}
          style={{ display: 'none' }}
        />
      </div>

      {files.length > 0 && (
        <ul className="mt-3 space-y-1.5" style={{ listStyle: 'none', padding: 0 }}>
          {files.map((f) => (
            <li
              key={f.id}
              className="flex items-center gap-2.5"
              style={{
                background: 'var(--e1)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 8,
                padding: '8px 10px',
              }}
            >
              <FileStatusIcon status={f.status} />
              <div className="flex-1 min-w-0">
                <div
                  style={{
                    fontSize: 12,
                    color: 'var(--text-hi)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {f.file.name}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-mid)' }}>
                  {formatBytes(f.file.size)} · {fileStatusLabel(f.status)}
                  {f.error ? ` — ${f.error}` : ''}
                </div>
              </div>
              {f.status === 'pending' && !isUploading && (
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
                  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  </svg>
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {pendingCount > 0 && (
        <div className="mt-3 flex justify-end">
          <button
            type="button"
            onClick={() => void handleStart()}
            disabled={isUploading}
            className="rounded-lg px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-50"
            style={{
              background: 'var(--accent)',
              color: 'var(--on-accent)',
            }}
          >
            {isUploading ? '업로드 중…' : `업로드 시작 (${pendingCount})`}
          </button>
        </div>
      )}
    </section>
  );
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
        width: 20,
        height: 20,
        borderRadius: 5,
        background: 'var(--e2)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color,
        flexShrink: 0,
      }}
    >
      {status === 'done' ? (
        <svg width="10" height="10" viewBox="0 0 16 16" fill="none">
          <path d="M3 8l3.5 3.5L13 5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : status === 'error' ? (
        <svg width="10" height="10" viewBox="0 0 16 16" fill="none">
          <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      ) : status === 'uploading' || status === 'transcribing' ? (
        <svg width="10" height="10" viewBox="0 0 16 16" fill="none">
          <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.5" opacity="0.3" />
          <path d="M8 2a6 6 0 0 1 6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <animateTransform attributeName="transform" type="rotate" from="0 8 8" to="360 8 8" dur="1s" repeatCount="indefinite" />
          </path>
        </svg>
      ) : (
        <svg width="9" height="9" viewBox="0 0 16 16" fill="none">
          <path d="M8 2v12M2 8h12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      )}
    </div>
  );
}
