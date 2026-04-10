// LLM-INPUT-BARRIER: this module owns the only summarize.service.ts in the
// worker process. PiiSanitizerService is wired in via the @Global
// PiiSanitizerModule (see app.module.ts).

import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';
import { SummarizeProcessor, SUMMARIZE_QUEUE } from './summarize.processor';
import { SummarizeService } from './summarize.service';
import { LLM_ADAPTER } from './llm.adapter';
import { StubLlmAdapter } from './stub-llm.adapter';
import { OpenAiLlmAdapter } from './openai-llm.adapter';

@Module({
  imports: [
    BullModule.registerQueue({
      name: SUMMARIZE_QUEUE,
    }),
  ],
  providers: [
    SummarizeProcessor,
    SummarizeService,
    StubLlmAdapter,
    OpenAiLlmAdapter,
    {
      provide: LLM_ADAPTER,
      inject: [ConfigService, OpenAiLlmAdapter, StubLlmAdapter],
      useFactory: (
        config: ConfigService,
        openAiAdapter: OpenAiLlmAdapter,
        stubAdapter: StubLlmAdapter,
      ) => {
        const provider = config.get<string>('LLM_PROVIDER') ?? 'stub';
        if (provider === 'openai') {
          return openAiAdapter;
        }
        return stubAdapter;
      },
    },
  ],
})
export class SummarizeModule {}
