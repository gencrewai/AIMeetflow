/**
 * useRealtimeTranscription — real-time streaming transcription via OpenAI Realtime API.
 *
 * Architecture:
 *   getUserMedia (24kHz mono) → AudioWorklet (Float32→PCM16)
 *   → WebSocket → NestJS RealtimeGateway → OpenAI Realtime API (gpt-4o-realtime-preview)
 *   ← transcript.delta / transcript.done events
 *
 * Server VAD on the backend suppresses background noise — only real speech
 * produces transcript events.
 */
import { useCallback, useRef, useState } from 'react';
import { getAccessToken, getApiBase } from '../lib/api';

export interface RealtimeTranscriptSegment {
  /** Partial text accumulated for the current utterance. */
  partial: string;
  /** Completed sentence (finalised by the model). */
  final?: string;
}

export interface UseRealtimeTranscriptionReturn {
  /** Completed sentences from the session. */
  sentences: string[];
  /** Current in-progress partial text. */
  partial: string;
  /** Whether recording + streaming is active. */
  recording: boolean;
  /** Elapsed milliseconds since start. */
  elapsedMs: number;
  /** Non-fatal warning / fatal error string. */
  error: string | null;
  start: (meetingId: string, language?: string) => Promise<void>;
  stop: () => void;
}

function buildWsUrl(meetingId: string): string {
  const apiBase = getApiBase();
  const token = getAccessToken();
  // Convert HTTP base URL → WS URL
  const wsBase = apiBase.replace(/^http/, 'ws');
  return `${wsBase}/audio/realtime?meeting_id=${encodeURIComponent(meetingId)}&access_token=${encodeURIComponent(token ?? '')}`;
}

export function useRealtimeTranscription(): UseRealtimeTranscriptionReturn {
  const [sentences, setSentences] = useState<string[]>([]);
  const [partial, setPartial] = useState('');
  const [recording, setRecording] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const workletNodeRef = useRef<AudioWorkletNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const partialRef = useRef('');
  const sessionReadyRef = useRef(false);

  const cleanup = useCallback(() => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    workletNodeRef.current?.disconnect();
    workletNodeRef.current = null;
    audioCtxRef.current?.close();
    audioCtxRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    wsRef.current?.close();
    wsRef.current = null;
  }, []);

  const start = useCallback(async (meetingId: string): Promise<void> => {
    setError(null);
    setSentences([]);
    setPartial('');
    setElapsedMs(0);
    partialRef.current = '';
    sessionReadyRef.current = false;

    // ── 1. Open WebSocket to backend ─────────────────────────────────────────
    const ws = new WebSocket(buildWsUrl(meetingId));
    wsRef.current = ws;

    await new Promise<void>((resolve, reject) => {
      ws.onopen = () => resolve();
      ws.onerror = () => reject(new Error('WebSocket 연결 실패'));
    });

    ws.onmessage = (event: MessageEvent) => {
      try {
        const msg = JSON.parse(event.data as string) as {
          type: string;
          delta?: string;
          transcript?: string;
          error?: { message: string };
        };

        if (msg.type === 'session.ready') {
          sessionReadyRef.current = true;
        } else if (msg.type === 'conversation.item.input_audio_transcription.delta' && msg.delta) {
          partialRef.current += msg.delta;
          setPartial(partialRef.current);
        } else if (msg.type === 'conversation.item.input_audio_transcription.completed' && msg.transcript) {
          const finalText = msg.transcript.trim();
          if (finalText) {
            setSentences((prev) => [...prev, finalText]);
          }
          partialRef.current = '';
          setPartial('');
        } else if (msg.type === 'error') {
          setError(msg.error?.message ?? 'OpenAI 오류');
        }
      } catch {
        // ignore malformed frames
      }
    };

    ws.onclose = () => {
      setRecording(false);
      setPartial('');
    };

    ws.onerror = () => {
      setError('WebSocket 연결 오류');
      setRecording(false);
    };

    // ── 2. Start microphone → AudioWorklet → WebSocket pipeline ──────────────
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    } catch {
      ws.close();
      throw new Error('마이크 접근 권한이 필요합니다');
    }
    streamRef.current = stream;

    // 24 kHz required by OpenAI Realtime API pcm16 format
    const audioCtx = new AudioContext({ sampleRate: 24000 });
    audioCtxRef.current = audioCtx;

    await audioCtx.audioWorklet.addModule('/worklets/audio-processor.js');

    const source = audioCtx.createMediaStreamSource(stream);
    const workletNode = new AudioWorkletNode(audioCtx, 'audio-capture-processor');
    workletNodeRef.current = workletNode;

    workletNode.port.onmessage = (e: MessageEvent<ArrayBuffer>) => {
      // Only send audio after session.updated is confirmed (session.ready signal)
      if (ws.readyState !== WebSocket.OPEN || !sessionReadyRef.current) return;
      // Encode PCM16 buffer as base64 and send as JSON per OpenAI Realtime API spec
      const bytes = new Uint8Array(e.data);
      let binary = '';
      for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      const base64 = btoa(binary);
      ws.send(JSON.stringify({ type: 'input_audio_buffer.append', audio: base64 }));
    };

    source.connect(workletNode);
    // Do NOT connect workletNode to audioCtx.destination — we don't want playback

    setRecording(true);
    timerRef.current = setInterval(() => setElapsedMs((ms) => ms + 1000), 1000);
  }, []);

  const stop = useCallback(() => {
    // Flush remaining audio before closing
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'input_audio_buffer.commit' }));
    }
    cleanup();
    setRecording(false);
  }, [cleanup]);

  return { sentences, partial, recording, elapsedMs, error, start, stop };
}
