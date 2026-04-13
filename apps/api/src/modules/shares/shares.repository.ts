import { Injectable } from '@nestjs/common'
import type { ShareLink as PrismaShareLink } from '@prisma/client'
import type { ShareLinkResponse } from '@meetflow/shared-types'
import { PrismaService } from '../../prisma/prisma.service'

@Injectable()
export class SharesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: {
    meetingId: string
    token: string
    permission: 'view' | 'comment'
    expiresAt: Date | null
    createdBy: string
  }): Promise<PrismaShareLink> {
    return this.prisma.shareLink.create({
      data: {
        meetingId: input.meetingId,
        token: input.token,
        permission: input.permission,
        expiresAt: input.expiresAt,
        createdBy: input.createdBy,
      }
    })
  }

  async findByToken(token: string): Promise<PrismaShareLink | null> {
    return this.prisma.shareLink.findUnique({ where: { token } })
  }

  async findById(id: string): Promise<PrismaShareLink | null> {
    return this.prisma.shareLink.findUnique({ where: { id } })
  }

  async findByMeeting(meetingId: string): Promise<PrismaShareLink[]> {
    return this.prisma.shareLink.findMany({
      where: { meetingId, revokedAt: null },
      orderBy: { createdAt: 'desc' }
    })
  }

  async revoke(id: string): Promise<PrismaShareLink> {
    return this.prisma.shareLink.update({
      where: { id },
      data: { revokedAt: new Date() }
    })
  }

  static toResponse(row: PrismaShareLink): ShareLinkResponse {
    return {
      id: row.id,
      meeting_id: row.meetingId,
      token: row.token,
      permission: row.permission,
      expires_at: row.expiresAt ? row.expiresAt.toISOString() : null,
      revoked_at: row.revokedAt ? row.revokedAt.toISOString() : null,
      created_by: row.createdBy,
      created_at: row.createdAt.toISOString(),
    }
  }
}
