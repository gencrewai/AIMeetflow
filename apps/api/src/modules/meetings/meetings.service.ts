import { Injectable, NotFoundException } from '@nestjs/common'
import type {
  CreateMeetingRequest,
  ListMeetingsQuery,
  MeetingResponse
} from '@meetflow/shared-types'
import { MeetingsRepository } from './meetings.repository'

/**
 * Meetings service — domain orchestration for meeting CRUD.
 *
 * S1: stubbed list/create/findOne so the controller layer is exercisable.
 * S2 will:
 *   - enforce ownership checks against the authenticated principal
 *   - emit BullMQ jobs when a recording transitions to "processing"
 *   - validate scheduling conflicts
 */
@Injectable()
export class MeetingsService {
  constructor(private readonly repo: MeetingsRepository) {}

  async list(_ownerId: string, _query: ListMeetingsQuery): Promise<MeetingResponse[]> {
    // FIXME(S2): apply pagination, status filter, q search
    return this.repo.list(_ownerId)
  }

  async findOne(id: string, _ownerId: string): Promise<MeetingResponse> {
    const meeting = await this.repo.findById(id)
    if (!meeting) {
      // FIXME(S2): also check ownership before throwing — leak resistance
      throw new NotFoundException(`meeting not found: ${id}`)
    }
    return meeting
  }

  async create(ownerId: string, input: CreateMeetingRequest): Promise<MeetingResponse> {
    const now = new Date().toISOString()
    // FIXME(S2): persist via repo, return the persisted row.
    // Returning a stub here so the wave-2 skeleton compiles end-to-end.
    return {
      id: '00000000-0000-0000-0000-000000000000',
      title: input.title,
      status: 'draft',
      language: input.language,
      owner_id: ownerId,
      created_at: now,
      updated_at: now,
      scheduled_at: input.scheduled_at ?? null
    }
  }
}
