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
   * Marks all previous versions for the meeting as non-current so at most one
   * version has isCurrent=true at any time.
   */
  async createVersion(input: CreateVersionInput): Promise<TranscriptVersionRecord> {
    return this.prisma.$transaction(async (tx) => {
      await tx.transcriptVersion.updateMany({
        where: { meetingId: input.meetingId, isCurrent: true },
        data: { isCurrent: false },
      });

      return tx.transcriptVersion.create({
        data: {
          meetingId: input.meetingId,
          version: input.version ?? 1,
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
