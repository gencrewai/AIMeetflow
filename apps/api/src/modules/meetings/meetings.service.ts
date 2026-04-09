import { Injectable, NotFoundException } from '@nestjs/common'
import type {
  CreateMeetingRequest,
  ListMeetingsQuery,
  MeetingResponse,
  UpdateMeetingRequest
} from '@meetflow/shared-types'
import { MeetingsRepository } from './meetings.repository'
import { TranscriptsRepository } from '../transcripts/transcripts.repository'

export interface TranscriptSegmentResponse {
  start_ms: number
  end_ms: number
  text: string
  speaker_id: string | null
}

export interface TranscriptResponse {
  version_id: string
  segments: TranscriptSegmentResponse[]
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
        speaker_id: s.speakerId,
      })),
    }
  }
}
