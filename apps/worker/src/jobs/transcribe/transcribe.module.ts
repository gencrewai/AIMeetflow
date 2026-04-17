import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';
import { TranscribeProcessor, TRANSCRIBE_QUEUE } from './transcribe.processor';
import { TranscribeService } from './transcribe.service';
import { STT_ADAPTER } from './stt.adapter';
import { StubSttAdapter } from './stub-stt.adapter';
import { WhisperSttAdapter } from './whisper-stt.adapter';
import { TranscriptRepository } from '../../repositories/transcript.repository';
import { DIARIZE_QUEUE } from '../diarize/diarize.processor';

@Module({
  imports: [
    BullModule.registerQueue({ name: TRANSCRIBE_QUEUE }),
    // Register diarize queue so TranscribeService can enqueue downstream jobs.
    // Note: summarize queue is no longer registered here — summarize is
    // triggered manually by the API layer (POST /meetings/:id/summarize).
    BullModule.registerQueue({ name: DIARIZE_QUEUE }),
  ],
  providers: [
    TranscribeProcessor,
    TranscribeService,
    TranscriptRepository,
    StubSttAdapter,
    WhisperSttAdapter,
    {
      provide: STT_ADAPTER,
      inject: [ConfigService, WhisperSttAdapter, StubSttAdapter],
      useFactory: (
        config: ConfigService,
        whisperAdapter: WhisperSttAdapter,
        stubAdapter: StubSttAdapter,
      ) => {
        const provider = config.get<string>('STT_PROVIDER') ?? 'stub';
        if (provider === 'whisper') {
          return whisperAdapter;
        }
        return stubAdapter;
      },
    },
  ],
})
export class TranscribeModule {}
