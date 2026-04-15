import { Injectable } from '@nestjs/common'
import { Prisma, type Meeting as PrismaMeeting } from '@prisma/client'
import type { MeetingResponse, MeetingStatus } from '@meetflow/shared-types'
import { PrismaService } from '../../prisma/prisma.service'

export interface ListMeetingsOptions {
  page: number
  limit: number
  status?: MeetingStatus
  q?: string
}

/**
 * Meetings repository — Prisma-backed persistence for the Meeting aggregate.
 *
 * Per 02-code: controllers must never call PrismaClient directly. This is the
 * only file that should ever own a PrismaService dependency for meetings.
 *
 * Soft-delete: every read filters `deletedAt: null`. The composite index
 * `[ownerId, deletedAt]` (see prisma/schema.prisma) is the hot path.
 */
@Injectable()
export class MeetingsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: {
    ownerId: string
    title: string
    language: 'ko' | 'en'
    scheduledAt: string | null
  }): Promise<MeetingResponse> {
    const row = await this.prisma.meeting.create({
      data: {
        ownerId: input.ownerId,
        title: input.title,
        language: input.language,
        scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null
      }
    })
    return this.toResponse(row)
  }

  async findByIdAndOwner(id: string, ownerId: string): Promise<MeetingResponse | null> {
    const row = await this.prisma.meeting.findFirst({
      where: { id, ownerId, deletedAt: null }
    })
    return row ? this.toResponse(row) : null
  }

  async listByOwner(
    ownerId: string,
    opts: ListMeetingsOptions
  ): Promise<MeetingResponse[]> {
    const where: Prisma.MeetingWhereInput = {
      ownerId,
      deletedAt: null
    }
    if (opts.status) {
      where.status = opts.status
    }
    if (opts.q) {
      where.title = { contains: opts.q, mode: 'insensitive' }
    }
    const rows = await this.prisma.meeting.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (opts.page - 1) * opts.limit,
      take: opts.limit
    })
    return rows.map((row) => this.toResponse(row))
  }

  /**
   * Soft-delete: returns true if a row was actually marked deleted (i.e., it
   * existed AND belonged to the owner AND wasn't already deleted). The caller
   * (service) maps a `false` result to a uniform NotFoundException to avoid
   * leaking existence of meetings owned by other users.
   */
  async update(
    id: string,
    ownerId: string,
    data: { title?: string; language?: 'ko' | 'en' }
  ): Promise<MeetingResponse | null> {
    const result = await this.prisma.meeting.updateMany({
      where: { id, ownerId, deletedAt: null },
      data: {
        ...(data.title !== undefined && { title: data.title }),
        ...(data.language !== undefined && { language: data.language })
      }
    })
    if (result.count === 0) return null
    return this.findByIdAndOwner(id, ownerId)
  }

  async softDelete(id: string, ownerId: string): Promise<boolean> {
    const result = await this.prisma.meeting.updateMany({
      where: { id, ownerId, deletedAt: null },
      data: { deletedAt: new Date() }
    })
    return result.count > 0
  }

  /**
   * System-level status transition (no ownership check). Used by the audio
   * events pipeline to transition Meeting.status to 'ready' after transcribe
   * completes. Caller must resolve meetingId from audioAsset.
   */
  async updateStatus(id: string, status: MeetingStatus): Promise<void> {
    await this.prisma.meeting.update({ where: { id }, data: { status } })
  }

  private toResponse(row: PrismaMeeting): MeetingResponse {
    return {
      id: row.id,
      title: row.title,
      status: row.status,
      language: row.language,
      owner_id: row.ownerId,
      created_at: row.createdAt.toISOString(),
      updated_at: row.updatedAt.toISOString(),
      scheduled_at: row.scheduledAt ? row.scheduledAt.toISOString() : null
    }
  }
}
