import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common'
import type {
  CreateMeetingRequest,
  EditTranscriptSegment,
  ListMeetingsQuery,
  MeetingResponse,
  MeetingSummary,
  SpeakerResponse,
  UpdateMeetingRequest
} from '@meetflow/shared-types'
import { MeetingsRepository } from './meetings.repository'
import { TranscriptsRepository } from '../transcripts/transcripts.repository'
import { PrismaService } from '../../prisma/prisma.service'

export interface TranscriptSegmentResponse {
  start_ms: number
  end_ms: number
  text: string
  speaker_id: string | null
  speaker_label: string | null
}

export interface TranscriptResponse {
  version_id: string
  segments: TranscriptSegmentResponse[]
}

export interface SummaryResponse {
  data: MeetingSummary | null
  status: 'ready' | 'pending'
}

/**
 * Meetings service — domain orchestration for meeting CRUD.
 *
 * All reads/writes are scoped to the authenticated owner. NotFoundException is
 * returned for both "doesn't exist" and "exists but not yours" so we don't leak
 * existence of other users' meetings.
 *
 * S3+ will:
 *   - emit BullMQ jobs when a recording transitions to "processing"
 *   - validate scheduling conflicts
 */
@Injectable()
export class MeetingsService {
  constructor(
    private readonly repo: MeetingsRepository,
    private readonly transcripts: TranscriptsRepository,
    private readonly prisma: PrismaService,
  ) {}

  async create(ownerId: string, input: CreateMeetingRequest): Promise<MeetingResponse> {
    return this.repo.create({
      ownerId,
      title: input.title,
      language: input.language,
      scheduledAt: input.scheduled_at ?? null
    })
  }

  async list(ownerId: string, query: ListMeetingsQuery): Promise<MeetingResponse[]> {
    return this.repo.listByOwner(ownerId, {
      page: query.page,
      limit: query.limit,
      status: query.status,
      q: query.q
    })
  }

  async findOne(id: string, ownerId: string): Promise<MeetingResponse> {
    const meeting = await this.repo.findByIdAndOwner(id, ownerId)
    if (!meeting) {
      throw new NotFoundException(`meeting not found: ${id}`)
    }
    return meeting
  }

  async update(id: string, ownerId: string, input: UpdateMeetingRequest): Promise<MeetingResponse> {
    const updated = await this.repo.update(id, ownerId, {
      title: input.title,
      language: input.language
    })
    if (!updated) {
      throw new NotFoundException(`meeting not found: ${id}`)
    }
    return updated
  }

  async softDelete(id: string, ownerId: string): Promise<void> {
    const ok = await this.repo.softDelete(id, ownerId)
    if (!ok) {
      throw new NotFoundException(`meeting not found: ${id}`)
    }
  }

  async getSummary(meetingId: string, ownerId: string): Promise<SummaryResponse> {
    const meeting = await this.repo.findByIdAndOwner(meetingId, ownerId)
    if (!meeting) throw new NotFoundException(`meeting not found: ${meetingId}`)

    const row = await this.prisma.meetingSummary.findFirst({
      where: { meetingId },
      orderBy: { createdAt: 'desc' }
    })

    if (!row) {
      return { data: null, status: 'pending' }
    }

    return {
      data: {
        id: row.id,
        meeting_id: row.meetingId,
        transcript_version_id: row.transcriptVersionId,
        summary: row.summary,
        decisions: row.decisions,
        action_items: row.actionItems,
        keywords: row.keywords,
        is_outdated: row.isOutdated,
        created_at: row.createdAt.toISOString(),
        updated_at: row.updatedAt.toISOString(),
      },
      status: 'ready',
    }
  }

  async getSpeakers(meetingId: string, ownerId: string): Promise<SpeakerResponse[]> {
    const meeting = await this.repo.findByIdAndOwner(meetingId, ownerId)
    if (!meeting) throw new NotFoundException(`meeting not found: ${meetingId}`)

    const rows = await this.prisma.speaker.findMany({
      where: { meetingId },
      orderBy: { createdAt: 'asc' }
    })

    return rows.map((r) => ({
      id: r.id,
      meeting_id: r.meetingId,
      label: r.label,
      display_name: r.displayName ?? null,
      status: r.status,
      created_at: r.createdAt.toISOString(),
    }))
  }

  async renameSpeaker(
    meetingId: string,
    speakerId: string,
    ownerId: string,
    displayName: string,
  ): Promise<SpeakerResponse> {
    const meeting = await this.repo.findByIdAndOwner(meetingId, ownerId)
    if (!meeting) throw new NotFoundException(`meeting not found: ${meetingId}`)

    const speaker = await this.prisma.speaker.findFirst({
      where: { id: speakerId, meetingId },
    })
    if (!speaker) throw new NotFoundException(`speaker not found: ${speakerId}`)

    const updated = await this.prisma.speaker.update({
      where: { id: speakerId },
      data: { displayName, status: 'renamed' },
    })

    return {
      id: updated.id,
      meeting_id: updated.meetingId,
      label: updated.label,
      display_name: updated.displayName ?? null,
      status: updated.status,
      created_at: updated.createdAt.toISOString(),
    }
  }

  /**
   * Edit transcript segments — creates a new version with the updated text.
   *
   * Flow:
   * 1. Ownership check
   * 2. Find current transcript version
   * 3. Create new version (version = current + 1, editedBy = ownerId)
   * 4. Copy all segments from current version, replacing text for matched IDs
   * 5. Mark existing MeetingSummary as outdated
   * 6. Return new version's segments
   *
   * All within a Prisma transaction for consistency.
   */
  async editTranscript(
    meetingId: string,
    ownerId: string,
    edits: EditTranscriptSegment[],
  ): Promise<TranscriptResponse> {
    const meeting = await this.repo.findByIdAndOwner(meetingId, ownerId)
    if (!meeting) throw new NotFoundException(`meeting not found: ${meetingId}`)

    const currentVersion = await this.transcripts.findCurrentVersion(meetingId)
    if (!currentVersion) {
      throw new BadRequestException('no transcript version exists for this meeting')
    }

    // Build a map of segment edits for O(1) lookup
    const editMap = new Map(edits.map((e) => [e.id, e.text]))

    // Validate that all requested segment IDs exist in the current version
    const currentSegmentIds = new Set(currentVersion.segments.map((s) => s.id))
    for (const edit of edits) {
      if (!currentSegmentIds.has(edit.id)) {
        throw new BadRequestException(`segment not found in current version: ${edit.id}`)
      }
    }

    const result = await this.prisma.$transaction(async (tx) => {
      // 1. Mark current version as not current
      await tx.transcriptVersion.updateMany({
        where: { meetingId, isCurrent: true },
        data: { isCurrent: false },
      })

      // 2. Create new version
      const newVersion = await tx.transcriptVersion.create({
        data: {
          meetingId,
          version: currentVersion.version + 1,
          isCurrent: true,
          editedBy: ownerId,
        },
      })

      // 3. Copy segments with text replacements
      const newSegments = currentVersion.segments.map((seg) => ({
        versionId: newVersion.id,
        meetingId,
        speakerId: seg.speakerId ?? null,
        startMs: seg.startMs,
        endMs: seg.endMs,
        text: editMap.get(seg.id) ?? seg.text,
      }))

      await tx.transcriptSegment.createMany({ data: newSegments })

      // 4. Mark existing summaries as outdated
      await tx.meetingSummary.updateMany({
        where: { meetingId, isOutdated: false },
        data: { isOutdated: true },
      })

      // 5. Fetch the newly created segments with speaker data
      const created = await tx.transcriptSegment.findMany({
        where: { versionId: newVersion.id },
        orderBy: { startMs: 'asc' },
        include: { speaker: true },
      })

      return { versionId: newVersion.id, segments: created }
    })

    return {
      version_id: result.versionId,
      segments: result.segments.map((s) => ({
        start_ms: s.startMs,
        end_ms: s.endMs,
        text: s.text,
        speaker_id: s.speakerId ?? null,
        speaker_label: s.speaker?.displayName ?? s.speaker?.label ?? null,
      })),
    }
  }

  async getTranscript(meetingId: string, ownerId: string): Promise<TranscriptResponse | null> {
    // Ownership check first
    const meeting = await this.repo.findByIdAndOwner(meetingId, ownerId)
    if (!meeting) throw new NotFoundException(`meeting not found: ${meetingId}`)

    const version = await this.transcripts.findCurrentVersion(meetingId)
    if (!version) return null

    return {
      version_id: version.id,
      segments: version.segments.map((s) => ({
        start_ms: s.startMs,
        end_ms: s.endMs,
        text: s.text,
        speaker_id: s.speakerId ?? null,
        speaker_label: s.speaker?.displayName ?? s.speaker?.label ?? null,
      })),
    }
  }
}
