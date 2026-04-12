import { Injectable } from '@nestjs/common'
import type { ShareLink } from '@prisma/client'
import type { ShareLinkResponse } from '@meetflow/shared-types'
import { PrismaService } from '../../prisma/prisma.service'

/**
 * ShareLinks repository — Prisma-backed persistence for share links.
 *
 * Per 02-code: controllers must never call PrismaClient directly.
 */
@Injectable()
export class SharesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: {
    meetingId: string
    permission: 'view' | 'comment'
    expiresAt: Date | null
    createdBy: string
  }): Promise<ShareLink> {
    return this.prisma.shareLink.create({
      data: {
        meetingId: data.meetingId,
        permission: data.permission,
        expiresAt: data.expiresAt,
        createdBy: data.createdBy,
      },
    })
  }

  async findByMeetingId(meetingId: string): Promise<ShareLink[]> {
    return this.prisma.shareLink.findMany({
      where: { meetingId },
      orderBy: { createdAt: 'desc' },
    })
  }

  async findById(id: string): Promise<ShareLink | null> {
    return this.prisma.shareLink.findUnique({ where: { id } })
  }

  async findByToken(token: string): Promise<ShareLink | null> {
    return this.prisma.shareLink.findUnique({ where: { token } })
  }

  async revoke(id: string): Promise<ShareLink> {
    return this.prisma.shareLink.update({
      where: { id },
      data: { revokedAt: new Date() },
    })
  }

  toResponse(row: ShareLink, frontendUrl: string): ShareLinkResponse {
    return {
      id: row.id,
      meeting_id: row.meetingId,
      token: row.token,
      permission: row.permission,
      url: `${frontendUrl}/shared/${row.token}`,
      expires_at: row.expiresAt ? row.expiresAt.toISOString() : null,
      revoked_at: row.revokedAt ? row.revokedAt.toISOString() : null,
      created_at: row.createdAt.toISOString(),
    }
  }
}
