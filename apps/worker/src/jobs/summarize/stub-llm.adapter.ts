// FIXME(S2): replace with the real LLM adapter (OpenAI / Anthropic / Vertex)
// selected via LLM_PROVIDER env var. Must continue to assume callers have
// already passed text through PiiSanitizerService.sanitize().

import { Injectable, Logger } from '@nestjs/common';
import type { LlmAdapter, LlmSummary } from './llm.adapter';

@Injectable()
export class StubLlmAdapter implements LlmAdapter {
  private readonly logger = new Logger(StubLlmAdapter.name);

  async summarize(text: string): Promise<LlmSummary> {
    this.logger.log(`stub LLM summarize — sanitized input length=${text.length}`);
    return {
      summary: '[stub summary — wire real LLM in S2]',
      decisions: ['[stub decision — wire real LLM in S2]'],
      actionItems: ['[stub action item — wire real LLM in S2]'],
      keywords: ['[stub keyword]'],
    };
  }
}
