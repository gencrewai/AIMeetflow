// FIXME(S2): replace with WhisperAdapter or DeepgramAdapter selected via STT_PROVIDER.

import { Injectable, Logger } from '@nestjs/common';
import type { SttAdapter, SttResult } from './stt.adapter';

@Injectable()
export class StubSttAdapter implements SttAdapter {
  private readonly logger = new Logger(StubSttAdapter.name);

  async transcribe(audioUrl: string, language: string): Promise<SttResult> {
    this.logger.log(`stub transcribe — audioUrl=${audioUrl} language=${language}`);
    return {
      segments: [
        {
          start: 0,
          end: 1,
          text: '[stub transcription — wire real STT in S2]',
        },
      ],
    };
  }
}
