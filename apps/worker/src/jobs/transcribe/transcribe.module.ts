import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { TranscribeProcessor, TRANSCRIBE_QUEUE } from './transcribe.processor';
import { TranscribeService } from './transcribe.service';
import { STT_ADAPTER } from './stt.adapter';
import { StubSttAdapter } from './stub-stt.adapter';
import { TranscriptRepository } from '../../repositories/transcript.repository';
import { DIARIZE_QUEUE } from '../diarize/diarize.processor';

@Module({
  imports: [
    BullModule.registerQueue({ name: TRANSCRIBE_QUEUE }),
    // Register diarize queue so TranscribeService can enqueue downstream jobs.
    BullModule.registerQueue({ name: DIARIZE_QUEUE }),
  ],
  providers: [
    TranscribeProcessor,
    TranscribeService,
    TranscriptRepository,
    // FIXME(S2): swap StubSttAdapter for WhisperAdapter / DeepgramAdapter
    // based on the STT_PROVIDER env var (factory provider).
    {
      provide: STT_ADAPTER,
      useClass: StubSttAdapter,
    },
  ],
})
export class TranscribeModule {}
