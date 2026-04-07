// FIXME(S2): replace with pyannote / Deepgram diarization adapter selected via DIARIZE_PROVIDER.

import { Injectable, Logger } from '@nestjs/common';
import type { DiarizeAdapter, DiarizeAdapterResult } from './diarize.adapter';

@Injectable()
export class StubDiarizeAdapter implements DiarizeAdapter {
  private readonly logger = new Logger(StubDiarizeAdapter.name);

  async diarize(audioUrl: string): Promise<DiarizeAdapterResult> {
    this.logger.log(`stub diarize — audioUrl=${audioUrl}`);
    return {
      speakers: [
        {
          id: 'speaker-0',
          segments: [{ start: 0, end: 1 }],
        },
      ],
    };
  }
}
