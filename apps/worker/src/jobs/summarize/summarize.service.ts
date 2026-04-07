// LLM-INPUT-BARRIER: this service is the only place in the worker process
// that constructs LLM calls. The PiiSanitizerService.sanitize() call below
// MUST run before any text is handed to the LLM adapter. Do not bypass.

import { Inject, Injectable, Logger } from '@nestjs/common';
import { PiiSanitizerService } from '../../common/pii-sanitizer/pii-sanitizer.service';
import { LLM_ADAPTER, type LlmAdapter } from './llm.adapter';
import type { SummarizeJobData, SummarizeJobResult } from './dto/summarize-job.dto';

@Injectable()
export class SummarizeService {
  private readonly logger = new Logger(SummarizeService.name);

  constructor(
    private readonly piiSanitizer: PiiSanitizerService,
    @Inject(LLM_ADAPTER) private readonly llm: LlmAdapter,
  ) {}

  async run(data: SummarizeJobData): Promise<SummarizeJobResult> {
    this.logger.log(
      `summarize.run meeting=${data.meetingId} transcript=${data.transcriptVersionId}`,
    );

    // 1. Fetch transcript text.
    // FIXME(S2): load real text from TranscriptVersionRepository via Prisma.
    const transcriptText = await this.fetchTranscriptText(data.transcriptVersionId);

    // 2. LLM-INPUT-BARRIER: all LLM inputs must be sanitized here.
    //    No code path may call llm.summarize() with raw text.
    const sanitizedText = this.piiSanitizer.sanitize(transcriptText);

    // 3. Call the LLM adapter with the sanitized text only.
    const llmResult = await this.llm.summarize(sanitizedText);

    // FIXME(S2): persist summary + action items to DB via Prisma.
    return {
      summary: llmResult.summary,
      actionItems: llmResult.actionItems,
    };
  }

  /**
   * Stub transcript loader. Replaced in S2 with a Prisma-backed repository.
   */
  private async fetchTranscriptText(transcriptVersionId: string): Promise<string> {
    // FIXME(S2): replace with TranscriptVersionRepository.getText().
    return `[stub transcript text for ${transcriptVersionId}]`;
  }
}
