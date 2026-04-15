import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface CreateVersionInput {
  meetingId: string;
  version?: number;
}

export interface CreateSegmentInput {
  versionId: string;
  meetingId: string;
  speakerId?: string;
  startMs: number;
  endMs: number;
  text: string;
}

export interface TranscriptVersionRecord {
  id: string;
  meetingId: string;
  version: number;
  isCurrent: boolean;
  editedBy: string | null;
  createdAt: Date;
}

export interface BatchResult {
  count: number;
}

/**
 * TranscriptRepository (worker) — data access layer for transcript persistence
 * within the worker process.
 *
 * Used by TranscribeService to persist STT results as TranscriptVersion +
 * TranscriptSegment rows after processing.
 *
 * Per 02-code: only repositories may inject PrismaService.
 *
 * Note: return types use local interfaces rather than generated Prisma types
 * to avoid a hard dependency on prisma generate output at typecheck time in
 * the worker package.
 */
@Injectable()
export class TranscriptRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Create a new TranscriptVersion for a meeting.
   *
   * Multi-file flow: a Meeting may have N AudioAssets, each producing its own
   * transcribe job → its own TranscriptVersion. Those versions coexist as
   * isCurrent=true because they cover DIFFERENT audio sources — none
   * supersedes another. The summarize job aggregates segments across all
   * current versions of a meeting to produce one shared MeetingSummary.
   *
   * Edit-driven supersession (user edits a transcript → creates a new version
   * and the old one becomes non-current) is handled elsewhere in
   * `apps/api/src/modules/meetings/meetings.service.ts#editTranscript`, which
   * explicitly flips the specific version being edited to isCurrent=false.
   * This repository intentionally does NOT unset other versions.
   *
   * Auto-increments version number based on the current max version for the meeting.
   */
  async createVersion(input: CreateVersionInput): Promise<TranscriptVersionRecord> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.transcriptVersion.findFirst({
        where: { meetingId: input.meetingId },
        orderBy: { version: 'desc' },
        select: { version: true },
      });
      const nextVersion = input.version ?? (existing?.version ?? 0) + 1;

      return tx.transcriptVersion.create({
        data: {
          meetingId: input.meetingId,
          version: nextVersion,
          isCurrent: true,
        },
      });
    });
  }

  /**
   * Batch-create transcript segments for a given version.
   * Returns the count of rows inserted.
   */
  async createSegments(segments: CreateSegmentInput[]): Promise<BatchResult> {
    if (segments.length === 0) {
      return { count: 0 };
    }
    return this.prisma.transcriptSegment.createMany({
      data: segments.map((s) => ({
        versionId: s.versionId,
        meetingId: s.meetingId,
        speakerId: s.speakerId ?? null,
        startMs: s.startMs,
        endMs: s.endMs,
        text: s.text,
      })),
    });
  }
}
