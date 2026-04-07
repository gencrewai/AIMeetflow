// LLM-INPUT-BARRIER: this module owns the only summarize.service.ts in the
// worker process. PiiSanitizerService is wired in via the @Global
// PiiSanitizerModule (see app.module.ts).

import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { SummarizeProcessor, SUMMARIZE_QUEUE } from './summarize.processor';
import { SummarizeService } from './summarize.service';
import { LLM_ADAPTER } from './llm.adapter';
import { StubLlmAdapter } from './stub-llm.adapter';

@Module({
  imports: [
    BullModule.registerQueue({
      name: SUMMARIZE_QUEUE,
    }),
  ],
  providers: [
    SummarizeProcessor,
    SummarizeService,
    // FIXME(S2): swap StubLlmAdapter for the real provider via LLM_PROVIDER.
    {
      provide: LLM_ADAPTER,
      useClass: StubLlmAdapter,
    },
  ],
})
export class SummarizeModule {}
