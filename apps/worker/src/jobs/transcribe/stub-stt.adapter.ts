import { Injectable, Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import type { SttAdapter, SttResult } from './stt.adapter';

/**
 * Deterministic stub STT adapter.
 *
 * Emits job.updateProgress() at 20% → 50% → 80% → 100% with small sleeps so
 * the API-side QueueEvents listener can demonstrate end-to-end SSE fan-out
 * without needing a real Whisper/Deepgram key (idle-safe default).
 */
@Injectable()
export class StubSttAdapter implements SttAdapter {
  private readonly logger = new Logger(StubSttAdapter.name);

  async transcribe(audioUrl: string, language: string, job?: Job): Promise<SttResult> {
    this.logger.log(`stub transcribe — audioUrl=${audioUrl} language=${language}`);
    const ticks = [20, 50, 80, 100];
    for (const pct of ticks) {
      if (job) await job.updateProgress(pct);
      await new Promise((r) => setTimeout(r, 250));
    }
    return {
      segments: [
        {
          start: 0,
          end: 1,
          text: '[stub transcription — wire real STT in a later slice]',
        },
      ],
    };
  }
}
