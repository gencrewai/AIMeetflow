// LLM-INPUT-BARRIER: this service is the only place in the worker process
// that constructs LLM calls. The PiiSanitizerService.sanitize() call below
// MUST run before any text is handed to the LLM adapter. Do not bypass.

import { Inject, Injectable, Logger } from '@nestjs/common';
import { PiiSanitizerService } from '../../common/pii-sanitizer/pii-sanitizer.service';
import { LLM_ADAPTER, type LlmAdapter } from './llm.adapter';
import type { SummarizeJobData, SummarizeJobResult } from './dto/summarize-job.dto';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class SummarizeService {
  private readonly logger = new Logger(SummarizeService.name);

  constructor(
    private readonly piiSanitizer: PiiSanitizerService,
    @Inject(LLM_ADAPTER) private readonly llm: LlmAdapter,
    private readonly prisma: PrismaService,
  ) {}

  async run(data: SummarizeJobData): Promise<SummarizeJobResult> {
    this.logger.log(
      `summarize.run meeting=${data.meetingId} transcript=${data.transcriptVersionId}`,
    );

    // 1. Fetch transcript text from DB. Aggregates all current TranscriptVersions
    //    of the meeting so a single shared summary covers every uploaded audio
    //    file (multi-file meeting flow). The transcriptVersionId on data is
    //    used only as the persistence key for upsert.
    const transcriptText = await this.fetchMeetingTranscriptText(data.meetingId);

    // 2. LLM-INPUT-BARRIER: all LLM inputs must be sanitized here.
    //    No code path may call llm.summarize() with raw text.
    const sanitizedText = this.piiSanitizer.sanitize(transcriptText);

    // 3. Call the LLM adapter with the sanitized text and language hint.
    const llmResult = await this.llm.summarize(sanitizedText, data.language);

    // 4. Persist summary to DB. There is no @@unique([meetingId, transcriptVersionId])
    //    on MeetingSummary, so a true upsert isn't available. Wrap findFirst + update/create
    //    in a transaction to close the TOCTOU window between the lookup and the write
    //    (concurrent re-runs of the same job would otherwise create duplicate rows).
    await this.prisma.$transaction(async (tx) => {
      const existing = await tx.meetingSummary.findFirst({
        where: { meetingId: data.meetingId, transcriptVersionId: data.transcriptVersionId },
        select: { id: true },
      });
      if (existing) {
        await tx.meetingSummary.update({
          where: { id: existing.id },
          data: {
            shortSummary: llmResult.shortSummary || null,
            summary: llmResult.summary,
            decisions: llmResult.decisions,
            actionItems: llmResult.actionItems,
            isOutdated: false,
          },
        });
      } else {
        await tx.meetingSummary.create({
          data: {
            meetingId: data.meetingId,
            transcriptVersionId: data.transcriptVersionId,
            shortSummary: llmResult.shortSummary || null,
            summary: llmResult.summary,
            decisions: llmResult.decisions,
            actionItems: llmResult.actionItems,
            isOutdated: false,
          },
        });
      }
    });

    this.logger.log(
      `summarize persisted meeting=${data.meetingId} actionItems=${llmResult.actionItems.length}`,
    );

    return {
      summary: llmResult.summary,
      actionItems: llmResult.actionItems,
    };
  }

  /**
   * Load transcript text for an ENTIRE meeting by aggregating segments across
   * all current TranscriptVersions of the meeting. Supports the multi-file
   * meeting flow where one Meeting can have several AudioAssets, each
   * producing its own TranscriptVersion, but a single shared MeetingSummary.
   *
   * Format: "화자 A: 세그먼트 텍스트\n화자 B: 세그먼트 텍스트\n..."
   * Segments are ordered by versionId then startMs so each file's transcript
   * stays contiguous.
   */
  private async fetchMeetingTranscriptText(meetingId: string): Promise<string> {
    const segments = await this.prisma.transcriptSegment.findMany({
      where: {
        meetingId,
        version: { isCurrent: true },
      },
      orderBy: [{ versionId: 'asc' }, { startMs: 'asc' }],
      select: {
        text: true,
        speaker: {
          select: { label: true },
        },
      },
    });

    if (segments.length === 0) {
      this.logger.warn(
        `fetchMeetingTranscriptText — no segments for meeting=${meetingId}`,
      );
      return `[transcript not available for meeting ${meetingId}]`;
    }

    return segments
      .map((seg) => {
        const speakerLabel = seg.speaker?.label ?? '화자 ?';
        return `${speakerLabel}: ${seg.text}`;
      })
      .join('\n');
  }

}
