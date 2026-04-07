/**
 * Pluggable Speech-to-Text adapter contract.
 *
 * Implementations: StubSttAdapter (S1), WhisperAdapter (S2), DeepgramAdapter (S2).
 * Selection is driven by the STT_PROVIDER env var.
 */
export interface SttSegment {
  start: number;
  end: number;
  text: string;
}

export interface SttResult {
  segments: SttSegment[];
}

export interface SttAdapter {
  transcribe(audioUrl: string, language: string): Promise<SttResult>;
}

/** DI token for the adapter (since interfaces are erased at runtime). */
export const STT_ADAPTER = Symbol('STT_ADAPTER');
