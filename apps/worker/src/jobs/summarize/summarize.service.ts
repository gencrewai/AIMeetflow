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

    // 3. Call the LLM adapter with the sanitized text only.
    const llmResult = await this.llm.summarize(sanitizedText);

    // 4. Persist summary to DB (upsert — idempotent on re-run).
    await this.prisma.meetingSummary.upsert({
      where: {
        // Unique constraint via composite uniqueness: meetingId + transcriptVersionId.
        // Prisma does not auto-generate a named unique for this pair, so we use
        // findFirst + create/update pattern instead.
        // Workaround: use the first matching record's id or create new.
        id: await this.findExistingSummaryId(data.meetingId, data.transcriptVersionId),
      },
      update: {
        summary: llmResult.summary,
        decisions: llmResult.decisions,
        actionItems: llmResult.actionItems,
        isOutdated: false,
      },
      create: {
        meetingId: data.meetingId,
        transcriptVersionId: data.transcriptVersionId,
        summary: llmResult.summary,
        decisions: llmResult.decisions,
        actionItems: llmResult.actionItems,
        isOutdated: false,
      },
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

  /**
   * Find the id of an existing MeetingSummary for the given meeting+version pair.
   * Returns a sentinel UUID that triggers the `create` branch of upsert when not found.
   */
  private async findExistingSummaryId(
    meetingId: string,
    transcriptVersionId: string,
  ): Promise<string> {
    const existing = await this.prisma.meetingSummary.findFirst({
      where: { meetingId, transcriptVersionId },
      select: { id: true },
    });
    // When not found, return a nil UUID so Prisma's upsert where: { id } finds nothing
    // and falls through to the create branch.
    return existing?.id ?? '00000000-0000-0000-0000-000000000000';
  }
}
