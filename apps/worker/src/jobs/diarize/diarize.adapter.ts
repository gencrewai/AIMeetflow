/**
 * Pluggable speaker-diarization adapter contract.
 *
 * Implementations: StubDiarizeAdapter (S1), pyannote / Deepgram diarization (S2).
 * Selection is driven by the DIARIZE_PROVIDER env var.
 */
export interface DiarizeAdapterSegment {
  start: number;
  end: number;
}

export interface DiarizeAdapterSpeaker {
  id: string;
  segments: DiarizeAdapterSegment[];
}

export interface DiarizeAdapterResult {
  speakers: DiarizeAdapterSpeaker[];
}

export interface DiarizeAdapter {
  diarize(audioUrl: string): Promise<DiarizeAdapterResult>;
}

/** DI token for the adapter (interfaces are erased at runtime). */
export const DIARIZE_ADAPTER = Symbol('DIARIZE_ADAPTER');
