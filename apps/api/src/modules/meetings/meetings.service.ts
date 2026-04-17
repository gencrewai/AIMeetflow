import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectQueue } from '@nestjs/bullmq'
import type { Queue } from 'bullmq'
import type {
  CreateMeetingRequest,
  EditTranscriptRequest,
  ListMeetingsQuery,
  MeetingResponse,
  MeetingSummary,
  SpeakerResponse,
  UpdateMeetingRequest
} from '@meetflow/shared-types'
import { MeetingsRepository } from './meetings.repository'
import { TranscriptsRepository } from '../transcripts/transcripts.repository'
import { PrismaService } from '../../prisma/prisma.service'
import { SUMMARIZE_QUEUE, type SummarizeJobData } from './summarize.queue'

export interface TranscriptSegmentResponse {
  id: string
  start_ms: number
  end_ms: number
  text: string
  speaker_id: string | null
  speaker_label: string | null
}

export interface TranscriptVersionEntry {
  version_id: string
  created_at: string
  segments: TranscriptSegmentResponse[]
}

export interface TranscriptResponse {
  versions: TranscriptVersionEntry[]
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
    @InjectQueue(SUMMARIZE_QUEUE) private readonly summarizeQueue: Queue<SummarizeJobData>,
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
        short_summary: row.shortSummary ?? null,
        summary: row.summary,
        decisions: row.decisions,
        action_items: row.actionItems,
        is_outdated: row.isOutdated,
        created_at: row.createdAt.toISOString(),
        updated_at: row.updatedAt.toISOString(),
      },
      status: 'ready',
    }
  }

  async editSummary(
    meetingId: string,
    ownerId: string,
    input: { summary: string; decisions: string[] }
  ): Promise<MeetingSummary> {
    const meeting = await this.repo.findByIdAndOwner(meetingId, ownerId)
    if (!meeting) throw new NotFoundException(`meeting not found: ${meetingId}`)

    const row = await this.prisma.meetingSummary.findFirst({
      where: { meetingId },
      orderBy: { createdAt: 'desc' }
    })
    if (!row) throw new NotFoundException('summary not found for this meeting')

    const updated = await this.prisma.meetingSummary.update({
      where: { id: row.id },
      data: {
        summary: input.summary,
        decisions: input.decisions,
        isOutdated: false,
      }
    })

    return {
      id: updated.id,
      meeting_id: updated.meetingId,
      transcript_version_id: updated.transcriptVersionId,
      short_summary: updated.shortSummary ?? null,
      summary: updated.summary,
      decisions: updated.decisions,
      action_items: updated.actionItems,
      is_outdated: updated.isOutdated,
      created_at: updated.createdAt.toISOString(),
      updated_at: updated.updatedAt.toISOString(),
    }
  }

  /**
   * Manually trigger summary generation for a meeting.
   *
   * Multi-file flow: a Meeting may have multiple current TranscriptVersions
   * (one per transcribed AudioAsset). The summarize worker aggregates segments
   * across all of them (see apps/worker/src/jobs/summarize/summarize.service.ts
   * #fetchMeetingTranscriptText) and upserts a single MeetingSummary row,
   * keyed by (meetingId + transcriptVersionId). We pass the most recent
   * current version id as the upsert key so re-running the job updates the
   * same row instead of creating duplicates.
   *
   * 400 if no transcript exists yet — the user must not be able to request
   * a summary before any audio has been transcribed.
   */
  async requestSummary(
    meetingId: string,
    ownerId: string,
  ): Promise<{ status: 'enqueued'; transcript_version_id: string; job_id: string }> {
    const meeting = await this.repo.findByIdAndOwner(meetingId, ownerId)
    if (!meeting) throw new NotFoundException(`meeting not found: ${meetingId}`)

    const latestVersion = await this.prisma.transcriptVersion.findFirst({
      where: { meetingId, isCurrent: true },
      orderBy: { createdAt: 'desc' },
      select: { id: true },
    })

    if (!latestVersion) {
      throw new BadRequestException(
        'no transcript available for this meeting yet — wait for transcription to finish',
      )
    }

    const job = await this.summarizeQueue.add('summarize', {
      meetingId,
      transcriptVersionId: latestVersion.id,
      language: meeting.language,
    }, {
      removeOnComplete: { age: 3600, count: 100 },
      removeOnFail: { age: 24 * 3600 },
      attempts: 3,
      backoff: { type: 'exponential', delay: 5000 },
    })

    return {
      status: 'enqueued',
      transcript_version_id: latestVersion.id,
      job_id: job.id ?? '',
    }
  }

  /**
   * System-triggered summary regeneration. Called by AudioEventsService after
   * transcribe job completes, so meetings that already have a MeetingSummary
   * get it refreshed automatically when new audio is added.
   *
   * Intentionally NO ownership check — this is a server-internal call, not
   * from a user request. The public manual flow (requestSummary) remains the
   * only user-facing entry point.
   *
   * Contract:
   *  - If no MeetingSummary exists → no-op, preserves manual-button flow.
   *  - If no current TranscriptVersion exists → no-op (should not happen after
   *    a successful transcribe event, but be defensive).
   *  - Otherwise → enqueue against the latest current TranscriptVersion.
   */
  async enqueueSummaryIfExists(meetingId: string): Promise<{ enqueued: boolean }> {
    const existing = await this.prisma.meetingSummary.findFirst({
      where: { meetingId },
      select: { id: true },
    })
    if (!existing) return { enqueued: false }

    const meeting = await this.prisma.meeting.findUnique({
      where: { id: meetingId },
      select: { language: true },
    })

    const latest = await this.prisma.transcriptVersion.findFirst({
      where: { meetingId, isCurrent: true },
      orderBy: { createdAt: 'desc' },
      select: { id: true },
    })
    if (!latest) return { enqueued: false }

    await this.summarizeQueue.add('summarize', {
      meetingId,
      transcriptVersionId: latest.id,
      language: meeting?.language,
    }, {
      removeOnComplete: { age: 3600, count: 100 },
      removeOnFail: { age: 24 * 3600 },
      attempts: 3,
      backoff: { type: 'exponential', delay: 5000 },
    })
    return { enqueued: true }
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

  async editTranscript(
    meetingId: string,
    ownerId: string,
    input: EditTranscriptRequest
  ): Promise<TranscriptResponse> {
    const meeting = await this.repo.findByIdAndOwner(meetingId, ownerId)
    if (!meeting) throw new NotFoundException(`meeting not found: ${meetingId}`)

    const currentVersion = await this.transcripts.findCurrentVersion(meetingId)
    if (!currentVersion) {
      throw new BadRequestException('no transcript version exists for this meeting')
    }

    // Validate all segment_ids belong to the current version
    const segmentIds = new Set(currentVersion.segments.map(s => s.id))
    for (const edit of input.segments) {
      if (!segmentIds.has(edit.segment_id)) {
        throw new BadRequestException(`segment not found in current version: ${edit.segment_id}`)
      }
    }

    const editMap = new Map(input.segments.map(s => [s.segment_id, s.text]))
    const newVersion = currentVersion.version + 1

    const result = await this.prisma.$transaction(async (tx) => {
      // Mark old version not current
      await tx.transcriptVersion.update({
        where: { id: currentVersion.id },
        data: { isCurrent: false }
      })

      // Create new version
      const created = await tx.transcriptVersion.create({
        data: {
          meetingId,
          version: newVersion,
          isCurrent: true,
          editedBy: ownerId,
        }
      })

      // Copy segments with text replacements
      const segmentData = currentVersion.segments.map(seg => ({
        versionId: created.id,
        meetingId,
        speakerId: seg.speakerId ?? null,
        startMs: seg.startMs,
        endMs: seg.endMs,
        text: editMap.get(seg.id) ?? seg.text,
      }))

      await tx.transcriptSegment.createMany({ data: segmentData })

      // Mark summaries outdated
      await tx.meetingSummary.updateMany({
        where: { meetingId },
        data: { isOutdated: true }
      })

      // Fetch the created version with segments
      return tx.transcriptVersion.findUniqueOrThrow({
        where: { id: created.id },
        include: {
          segments: {
            orderBy: { startMs: 'asc' },
            include: { speaker: true }
          }
        }
      })
    })

    return {
      versions: [{
        version_id: result.id,
        created_at: result.createdAt.toISOString(),
        segments: result.segments.map(s => ({
          id: s.id,
          start_ms: s.startMs,
          end_ms: s.endMs,
          text: s.text,
          speaker_id: s.speakerId ?? null,
          speaker_label: s.speaker?.displayName ?? s.speaker?.label ?? null,
        })),
      }],
    }
  }

  /**
   * Persist an in-browser realtime STT session as a new TranscriptVersion.
   *
   * Record-first flow: the browser collects completed sentences via the
   * realtime STT socket while recording. On stop, the web client posts the
   * full sentence array here so users returning to the meeting see the same
   * transcript as file-upload flows, and the summary worker can operate on it
   * uniformly.
   *
   * Version bumping mirrors editTranscript: the previous isCurrent version
   * (if any) is flipped to false and a new version is created with
   * isCurrent=true. Segment timings are coarse (1s/sentence) — the realtime
   * path does not have word-level timestamps; this is a deliberate trade-off
   * for simplicity until the realtime socket carries timing.
   */
  async saveRealtimeTranscript(
    meetingId: string,
    ownerId: string,
    sentences: string[]
  ): Promise<TranscriptResponse> {
    const meeting = await this.repo.findByIdAndOwner(meetingId, ownerId)
    if (!meeting) throw new NotFoundException(`meeting not found: ${meetingId}`)

    // Multi-file flow: do NOT flip prior versions to isCurrent=false.
    // Each recording coexists as a separate current version, mirroring the
    // file-upload path (worker TranscriptRepository.createVersion).
    const maxVersion = await this.prisma.transcriptVersion.findFirst({
      where: { meetingId },
      orderBy: { version: 'desc' },
      select: { version: true },
    })
    const nextVersion = (maxVersion?.version ?? 0) + 1

    const result = await this.prisma.$transaction(async (tx) => {
      const created = await tx.transcriptVersion.create({
        data: {
          meetingId,
          version: nextVersion,
          isCurrent: true,
          editedBy: ownerId,
        }
      })

      const segmentData = sentences.map((text, idx) => ({
        versionId: created.id,
        meetingId,
        speakerId: null,
        startMs: idx * 1000,
        endMs: (idx + 1) * 1000,
        text,
      }))

      await tx.transcriptSegment.createMany({ data: segmentData })

      await tx.meeting.update({
        where: { id: meetingId },
        data: { status: 'ready' }
      })

      return tx.transcriptVersion.findUniqueOrThrow({
        where: { id: created.id },
        include: {
          segments: {
            orderBy: { startMs: 'asc' },
            include: { speaker: true }
          }
        }
      })
    })

    return {
      versions: [{
        version_id: result.id,
        created_at: result.createdAt.toISOString(),
        segments: result.segments.map((s) => ({
          id: s.id,
          start_ms: s.startMs,
          end_ms: s.endMs,
          text: s.text,
          speaker_id: s.speakerId ?? null,
          speaker_label: s.speaker?.displayName ?? s.speaker?.label ?? null,
        })),
      }],
    }
  }

  async getTranscript(meetingId: string, ownerId: string): Promise<TranscriptResponse | null> {
    // Ownership check first
    const meeting = await this.repo.findByIdAndOwner(meetingId, ownerId)
    if (!meeting) throw new NotFoundException(`meeting not found: ${meetingId}`)

    const allVersions = await this.transcripts.findAllCurrentVersions(meetingId)
    if (allVersions.length === 0) return null

    return {
      versions: allVersions.map((v) => ({
        version_id: v.id,
        created_at: v.createdAt.toISOString(),
        segments: v.segments.map((s) => ({
          id: s.id,
          start_ms: s.startMs,
          end_ms: s.endMs,
          text: s.text,
          speaker_id: s.speakerId ?? null,
          speaker_label: s.speaker?.displayName ?? s.speaker?.label ?? null,
        })),
      })),
    }
  }
}
