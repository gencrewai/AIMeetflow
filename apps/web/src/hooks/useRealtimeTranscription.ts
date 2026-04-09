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

export interface UseRealtimeTranscriptionReturn {
  /** Completed sentences from the session. */
  sentences: string[];
  /** Current in-progress partial text. */
  partial: string;
  /** Whether recording + streaming is active. */
  recording: boolean;
  /** True while connecting (WS open + session.ready not yet received). */
  connecting: boolean;
  /** True once session.ready received — audio is flowing to OpenAI. */
  sessionReady: boolean;
  /** Elapsed milliseconds since start. */
  elapsedMs: number;
  /** Current audio volume 0–1 (updated ~30fps). */
  volume: number;
  /** Non-fatal warning / fatal error string. */
  error: string | null;
  start: (meetingId: string) => Promise<void>;
  stop: () => void;
}

function buildWsUrl(meetingId: string): string {
  const apiBase = getApiBase();
  const token = getAccessToken();
  const wsBase = apiBase.replace(/^http/, 'ws');
  return `${wsBase}/audio/realtime?meeting_id=${encodeURIComponent(meetingId)}&access_token=${encodeURIComponent(token ?? '')}`;
}

export function useRealtimeTranscription(): UseRealtimeTranscriptionReturn {
  const [sentences, setSentences] = useState<string[]>([]);
  const [partial, setPartial] = useState('');
  const [recording, setRecording] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [volume, setVolume] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const workletNodeRef = useRef<AudioWorkletNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const volumeRafRef = useRef<number | null>(null);
  const partialRef = useRef('');
  const sessionReadyRef = useRef(false);

  const cleanup = useCallback(() => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    if (volumeRafRef.current) { cancelAnimationFrame(volumeRafRef.current); volumeRafRef.current = null; }
    workletNodeRef.current?.disconnect();
    workletNodeRef.current = null;
    analyserRef.current?.disconnect();
    analyserRef.current = null;
    audioCtxRef.current?.close();
    audioCtxRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    wsRef.current?.close();
    wsRef.current = null;
    setVolume(0);
  }, []);

  const start = useCallback(async (meetingId: string): Promise<void> => {
    setError(null);
    setSentences([]);
    setPartial('');
    setElapsedMs(0);
    setSessionReady(false);
    setConnecting(true);
    partialRef.current = '';
    sessionReadyRef.current = false;

    // ── 1. Open WebSocket to backend ─────────────────────────────────────────
    let ws: WebSocket;
    try {
      ws = new WebSocket(buildWsUrl(meetingId));
      wsRef.current = ws;

      await new Promise<void>((resolve, reject) => {
        ws.onopen = () => resolve();
        ws.onerror = () => reject(new Error('서버에 연결할 수 없습니다'));
        // 10s timeout for WS open
        const t = setTimeout(() => reject(new Error('연결 시간 초과')), 10000);
        ws.onopen = () => { clearTimeout(t); resolve(); };
      });
    } catch (err) {
      setConnecting(false);
      throw err;
    }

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
          setSessionReady(true);
          setConnecting(false);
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
      setConnecting(false);
      setSessionReady(false);
      setPartial('');
      setVolume(0);
    };

    ws.onerror = () => {
      setError('WebSocket 연결 오류');
      setRecording(false);
      setConnecting(false);
    };

    // ── 2. Start microphone → AudioWorklet → WebSocket pipeline ──────────────
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    } catch {
      ws.close();
      setConnecting(false);
      throw new Error('마이크 접근 권한이 필요합니다');
    }
    streamRef.current = stream;

    // 24 kHz required by OpenAI Realtime API pcm16 format
    const audioCtx = new AudioContext({ sampleRate: 24000 });
    audioCtxRef.current = audioCtx;

    // ── 3. Volume analyser for waveform UI ────────────────────────────────────
    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 256;
    analyserRef.current = analyser;

    const dataArray = new Uint8Array(analyser.frequencyBinCount);
    const tickVolume = (): void => {
      if (!analyserRef.current) return;
      analyserRef.current.getByteFrequencyData(dataArray);
      const avg = dataArray.reduce((s, v) => s + v, 0) / dataArray.length;
      setVolume(avg / 255);
      volumeRafRef.current = requestAnimationFrame(tickVolume);
    };
    volumeRafRef.current = requestAnimationFrame(tickVolume);

    await audioCtx.audioWorklet.addModule('/worklets/audio-processor.js');

    const source = audioCtx.createMediaStreamSource(stream);
    const workletNode = new AudioWorkletNode(audioCtx, 'audio-capture-processor');
    workletNodeRef.current = workletNode;

    // Connect: source → analyser (for volume) and source → worklet (for PCM)
    source.connect(analyser);
    source.connect(workletNode);
    // Do NOT connect to audioCtx.destination — no playback

    workletNode.port.onmessage = (e: MessageEvent<ArrayBuffer>) => {
      if (ws.readyState !== WebSocket.OPEN || !sessionReadyRef.current) return;
      // Encode PCM16 as base64 per OpenAI Realtime API spec
      const bytes = new Uint8Array(e.data);
      let binary = '';
      for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      ws.send(JSON.stringify({ type: 'input_audio_buffer.append', audio: btoa(binary) }));
    };

    setRecording(true);
    timerRef.current = setInterval(() => setElapsedMs((ms) => ms + 1000), 1000);
  }, []);

  const stop = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'input_audio_buffer.commit' }));
    }
    cleanup();
    setRecording(false);
    setConnecting(false);
    setSessionReady(false);
  }, [cleanup]);

  return { sentences, partial, recording, connecting, sessionReady, elapsedMs, volume, error, start, stop };
}
