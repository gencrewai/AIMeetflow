import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { DiarizeProcessor, DIARIZE_QUEUE } from './diarize.processor';
import { DiarizeService } from './diarize.service';
import { DIARIZE_ADAPTER } from './diarize.adapter';
import { StubDiarizeAdapter } from './stub-diarize.adapter';

@Module({
  imports: [
    BullModule.registerQueue({
      name: DIARIZE_QUEUE,
    }),
  ],
  providers: [
    DiarizeProcessor,
    DiarizeService,
    // FIXME(S2): swap StubDiarizeAdapter for the real provider via DIARIZE_PROVIDER.
    {
      provide: DIARIZE_ADAPTER,
      useClass: StubDiarizeAdapter,
    },
  ],
})
export class DiarizeModule {}
