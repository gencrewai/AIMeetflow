import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import type { AudioMime, MeetingResponse } from '@meetflow/shared-types';
import {
  api,
  ApiError,
  getAccessToken,
  getApiBase,
  uploadToStorage,
} from '../lib/api';
import { STRINGS } from '../constants/strings';

type Phase = 'idle' | 'uploading' | 'enqueued' | 'active' | 'progress' | 'completed' | 'failed';

function guessMime(file: File): AudioMime {
  // Map common browser types into our enum; default to webm since that's
  // what MediaRecorder produces in Chromium.
  const t = file.type;
  if (t === 'audio/webm') return 'audio/webm';
  if (t === 'audio/wav' || t === 'audio/x-wav') return 'audio/wav';
  if (t === 'audio/mpeg' || t === 'audio/mp3') return 'audio/mpeg';
  if (t === 'audio/m4a' || t === 'audio/x-m4a') return 'audio/x-m4a';
  return 'audio/webm';
}

function MeetingDetailPage(): JSX.Element {
  const { id: meetingId } = useParams<{ id: string }>();
  const [phase, setPhase] = useState<Phase>('idle');
  const [progress, setProgress] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [audioId, setAudioId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const meetingQuery = useQuery<MeetingResponse, ApiError>({
    queryKey: ['meeting', meetingId],
    queryFn: () => api.meetings.get(meetingId!),
    enabled: !!meetingId,
  });

  // Subscribe to SSE once we have an audioId.
  useEffect(() => {
    if (!audioId) return;
    const token = getAccessToken();
    if (!token) {
      setError(STRINGS.meetingDetail.errorNotAuthenticated);
      return;
    }
    // SECURITY NOTE: EventSource does not support custom headers.
    // The access token is passed as a URL query parameter, which may appear in
    // server access logs, browser history, and proxy/CDN logs.
    // TODO(S8): replace with a short-lived SSE ticket endpoint to avoid token exposure.
    const url = `${getApiBase()}/audio/${audioId}/sse?access_token=${encodeURIComponent(token)}`;
    const source = new EventSource(url);

    const handle = (phaseName: Phase) => (event: MessageEvent): void => {
      try {
        const data = JSON.parse(event.data) as { progress?: number };
        setPhase(phaseName);
        if (typeof data.progress === 'number') setProgress(data.progress);
      } catch {
        setPhase(phaseName);
      }
    };

    source.addEventListener('active', handle('active') as EventListener);
    source.addEventListener('progress', handle('progress') as EventListener);
    source.addEventListener('completed', ((event: MessageEvent): void => {
      handle('completed')(event);
      source.close();
    }) as EventListener);
    source.addEventListener('failed', ((event: MessageEvent): void => {
      handle('failed')(event);
      source.close();
    }) as EventListener);
    // heartbeat events are ignored — their only job is to keep the pipe open.

    source.onerror = (): void => {
      // EventSource auto-reconnects on transient errors; only surface a hard
      // failure when the connection is closed.
      if (source.readyState === EventSource.CLOSED) {
        setError(STRINGS.meetingDetail.errorSseClosed);
      }
    };

    return (): void => {
      source.close();
    };
  }, [audioId]);

  const handleUpload = async (): Promise<void> => {
    setError(null);
    const file = fileRef.current?.files?.[0];
    if (!file || !meetingId) return;
    try {
      setPhase('uploading');
      setProgress(0);
      const contentType = guessMime(file);
      const presigned = await api.audio.requestUploadUrl({
        meeting_id: meetingId,
        content_type: contentType,
        size_bytes: file.size,
      });
      await uploadToStorage(presigned.upload_url, file, contentType);
      setPhase('enqueued');
      await api.audio.startTranscribe(presigned.audio_asset_id);
      setAudioId(presigned.audio_asset_id);
    } catch (err) {
      setPhase('failed');
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  if (!meetingId) {
    return <p className="p-8">{STRINGS.meetingDetail.missingId}</p>;
  }

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8">
      <div className="mx-auto max-w-3xl">
        <Link to="/meetings" className="text-sm text-slate-600 hover:text-slate-900">
          {STRINGS.meetingDetail.backLink}
        </Link>

        {meetingQuery.isLoading && (
          <p className="mt-6 text-sm text-slate-600">{STRINGS.meetingDetail.loading}</p>
        )}
        {meetingQuery.isError && (
          <p className="mt-6 text-sm text-red-600">{STRINGS.meetingDetail.errorLoadFailed}</p>
        )}

        {meetingQuery.data && (
          <>
            <header className="mt-4 mb-6">
              <h1 className="text-2xl font-semibold text-slate-900">
                {meetingQuery.data.title}
              </h1>
              <p className="text-sm text-slate-500">
                {meetingQuery.data.language.toUpperCase()} · {meetingQuery.data.status}
              </p>
            </header>

            <section className="rounded-md border border-slate-200 bg-white p-4">
              <h2 className="mb-3 text-base font-medium text-slate-900">
                {STRINGS.meetingDetail.uploadSectionHeading}
              </h2>
              <input
                ref={fileRef}
                type="file"
                accept="audio/*"
                className="block text-sm text-slate-700"
              />
              <button
                type="button"
                onClick={() => {
                  void handleUpload();
                }}
                disabled={phase === 'uploading' || phase === 'active' || phase === 'progress'}
                className="mt-3 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:bg-slate-400"
              >
                {STRINGS.meetingDetail.uploadAndTranscribeButton}
              </button>

              {phase !== 'idle' && (
                <div className="mt-4">
                  <p className="text-sm text-slate-700">
                    {STRINGS.meetingDetail.phaseLabel}{' '}
                    <span className="font-medium">{phase}</span>
                    {progress > 0 && <> · {progress}%</>}
                  </p>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full bg-slate-900 transition-all"
                      style={{ width: `${phase === 'completed' ? 100 : progress}%` }}
                    />
                  </div>
                </div>
              )}

              {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
            </section>
          </>
        )}
      </div>
    </div>
  );
}

export default MeetingDetailPage;
