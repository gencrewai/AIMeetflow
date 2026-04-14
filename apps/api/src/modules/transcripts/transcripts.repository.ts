import { Injectable } from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import type { TranscriptVersion, TranscriptSegment, Speaker, Prisma } from '@prisma/client'

export interface CreateVersionInput {
  meetingId: string
  version?: number
}

export interface CreateSegmentInput {
  versionId: string
  meetingId: string
  speakerId?: string
  startMs: number
  endMs: number
  text: string
}

/**
 * TranscriptsRepository — data access layer for transcript persistence.
 *
 * Consumed by:
 *   - apps/api (future transcript read endpoints)
 *   - apps/worker (via TranscriptRepository — see apps/worker/src/repositories)
 *
 * Per 02-code: only repositories may inject PrismaService.
 */
@Injectable()
export class TranscriptsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Create a new TranscriptVersion for a meeting.
   * Marks all previous versions for the meeting as non-current.
   */
  async createVersion(input: CreateVersionInput): Promise<TranscriptVersion> {
    return this.prisma.$transaction(async (tx) => {
      // Mark existing versions as not current
      await tx.transcriptVersion.updateMany({
        where: { meetingId: input.meetingId, isCurrent: true },
        data: { isCurrent: false }
      })

      return tx.transcriptVersion.create({
        data: {
          meetingId: input.meetingId,
          version: input.version ?? 1,
          isCurrent: true
        }
      })
    })
  }

  /**
   * Batch-create transcript segments for a version.
   * Uses createMany for efficiency — no individual round-trips per segment.
   */
  async createSegments(
    segments: CreateSegmentInput[]
  ): Promise<Prisma.BatchPayload> {
    return this.prisma.transcriptSegment.createMany({
      data: segments.map((s) => ({
        versionId: s.versionId,
        meetingId: s.meetingId,
        speakerId: s.speakerId ?? null,
        startMs: s.startMs,
        endMs: s.endMs,
        text: s.text
      }))
    })
  }

  /**
   * Retrieve the current (latest) transcript version for a meeting,
   * including all segments ordered by start time with their associated speaker.
   */
  async findCurrentVersion(
    meetingId: string
  ): Promise<(TranscriptVersion & { segments: (TranscriptSegment & { speaker: Speaker | null })[] }) | null> {
    return this.prisma.transcriptVersion.findFirst({
      where: { meetingId, isCurrent: true },
      include: {
        segments: {
          orderBy: { startMs: 'asc' },
          include: { speaker: true }
        }
      }
    })
  }
}
