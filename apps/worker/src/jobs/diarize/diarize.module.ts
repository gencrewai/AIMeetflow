import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';
import { DiarizeProcessor, DIARIZE_QUEUE } from './diarize.processor';
import { DiarizeService } from './diarize.service';
import { DIARIZE_ADAPTER } from './diarize.adapter';
import { StubDiarizeAdapter } from './stub-diarize.adapter';
import { SilenceDiarizeAdapter } from './silence-diarize.adapter';

@Module({
  imports: [
    BullModule.registerQueue({
      name: DIARIZE_QUEUE,
    }),
  ],
  providers: [
    DiarizeProcessor,
    DiarizeService,
    // SilenceDiarizeAdapter needs PrismaService (loaded from global PrismaModule).
    // Explicitly declare it here so the factory can reference it.
    SilenceDiarizeAdapter,
    StubDiarizeAdapter,
    {
      provide: DIARIZE_ADAPTER,
      inject: [ConfigService, SilenceDiarizeAdapter, StubDiarizeAdapter],
      useFactory: (
        config: ConfigService,
        silenceAdapter: SilenceDiarizeAdapter,
        stubAdapter: StubDiarizeAdapter,
      ) => {
        const provider = config.get<string>('DIARIZE_PROVIDER') ?? 'stub';
        if (provider === 'whisper-silence') {
          return silenceAdapter;
        }
        return stubAdapter;
      },
    },
  ],
})
export class DiarizeModule {}
