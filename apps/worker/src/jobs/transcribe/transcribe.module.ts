import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { TranscribeProcessor, TRANSCRIBE_QUEUE } from './transcribe.processor';
import { TranscribeService } from './transcribe.service';
import { STT_ADAPTER } from './stt.adapter';
import { WhisperSttAdapter } from './whisper-stt.adapter';
import { TranscriptRepository } from '../../repositories/transcript.repository';
import { DIARIZE_QUEUE } from '../diarize/diarize.processor';
import { SUMMARIZE_QUEUE } from '../summarize/summarize.processor';

@Module({
  imports: [
    BullModule.registerQueue({ name: TRANSCRIBE_QUEUE }),
    // Register diarize queue so TranscribeService can enqueue downstream jobs.
    BullModule.registerQueue({ name: DIARIZE_QUEUE }),
    // Register summarize queue so TranscribeService can enqueue summarize jobs.
    BullModule.registerQueue({ name: SUMMARIZE_QUEUE }),
  ],
  providers: [
    TranscribeProcessor,
    TranscribeService,
    TranscriptRepository,
    {
      provide: STT_ADAPTER,
      useClass: WhisperSttAdapter,
    },
  ],
})
export class TranscribeModule {}
