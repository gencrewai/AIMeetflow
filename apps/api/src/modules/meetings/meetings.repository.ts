import { Injectable } from '@nestjs/common'
import type { MeetingResponse } from '@meetflow/shared-types'

/**
 * Meetings repository — Prisma-backed persistence for the Meeting aggregate.
 *
 * S1: in-memory placeholder so the service layer compiles. All methods will be
 * replaced with PrismaService calls in S2 once the schema is generated.
 *
 * Per 02-code: controllers must never call PrismaClient directly. This is the
 * only file that should ever own a PrismaService dependency for meetings.
 */
@Injectable()
export class MeetingsRepository {
  async findById(_id: string): Promise<MeetingResponse | null> {
    // FIXME(S2): wire to PrismaService.meeting.findUnique
    return null
  }

  async list(_ownerId: string): Promise<MeetingResponse[]> {
    // FIXME(S2): wire to PrismaService.meeting.findMany with cursor pagination
    return []
  }

  async create(_input: {
    ownerId: string
    title: string
    language: 'ko' | 'en'
    scheduledAt: string | null
  }): Promise<MeetingResponse> {
    // FIXME(S2): wire to PrismaService.meeting.create
    throw new Error('FIXME(S2): MeetingsRepository.create not implemented')
  }
}
