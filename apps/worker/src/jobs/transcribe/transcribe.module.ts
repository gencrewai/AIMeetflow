import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { TranscribeProcessor, TRANSCRIBE_QUEUE } from './transcribe.processor';
import { TranscribeService } from './transcribe.service';
import { STT_ADAPTER } from './stt.adapter';
import { StubSttAdapter } from './stub-stt.adapter';

@Module({
  imports: [
    BullModule.registerQueue({
      name: TRANSCRIBE_QUEUE,
    }),
  ],
  providers: [
    TranscribeProcessor,
    TranscribeService,
    // FIXME(S2): swap StubSttAdapter for WhisperAdapter / DeepgramAdapter
    // based on the STT_PROVIDER env var (factory provider).
    {
      provide: STT_ADAPTER,
      useClass: StubSttAdapter,
    },
  ],
})
export class TranscribeModule {}
