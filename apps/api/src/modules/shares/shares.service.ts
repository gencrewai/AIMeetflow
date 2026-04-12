import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import type {
  CreateShareLinkRequest,
  ShareLinkResponse,
  SharedMeetingResponse,
} from '@meetflow/shared-types'
import { SharesRepository } from './shares.repository'
import { MeetingsRepository } from '../meetings/meetings.repository'
import { PrismaService } from '../../prisma/prisma.service'

/**
 * Shares service — domain orchestration for share link CRUD + public access.
 *
 * Security:
 *  - createShareLink / getShareLinks: only meeting owner
 *  - revokeShareLink: only the link creator
 *  - getSharedMeeting: public (no auth), guarded by token + expiry + revocation
 */
@Injectable()
export class SharesService {
  private readonly frontendUrl: string

  constructor(
    private readonly repo: SharesRepository,
    private readonly meetingsRepo: MeetingsRepository,
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    this.frontendUrl =
      this.config.get<string>('FRONTEND_URL') ?? 'http://localhost:3030'
  }

  async createShareLink(
    meetingId: string,
    ownerId: string,
    input: CreateShareLinkRequest,
  ): Promise<ShareLinkResponse> {
    // Ownership check
    const meeting = await this.meetingsRepo.findByIdAndOwner(meetingId, ownerId)
    if (!meeting) {
      throw new NotFoundException(`meeting not found: ${meetingId}`)
    }

    let expiresAt: Date | null = null
    if (input.expires_in_days) {
      expiresAt = new Date()
      expiresAt.setDate(expiresAt.getDate() + input.expires_in_days)
    }

    const link = await this.repo.create({
      meetingId,
      permission: input.permission ?? 'view',
      expiresAt,
      createdBy: ownerId,
    })

    return this.repo.toResponse(link, this.frontendUrl)
  }

  async getShareLinks(
    meetingId: string,
    ownerId: string,
  ): Promise<ShareLinkResponse[]> {
    // Ownership check
    const meeting = await this.meetingsRepo.findByIdAndOwner(meetingId, ownerId)
    if (!meeting) {
      throw new NotFoundException(`meeting not found: ${meetingId}`)
    }

    const links = await this.repo.findByMeetingId(meetingId)
    return links.map((l) => this.repo.toResponse(l, this.frontendUrl))
  }

  async revokeShareLink(id: string, userId: string): Promise<void> {
    const link = await this.repo.findById(id)
    if (!link) {
      throw new NotFoundException(`share link not found: ${id}`)
    }
    if (link.createdBy !== userId) {
      throw new ForbiddenException('only the creator can revoke a share link')
    }
    if (link.revokedAt) {
      // Already revoked — idempotent
      return
    }
    await this.repo.revoke(id)
  }

  async getSharedMeeting(token: string): Promise<SharedMeetingResponse> {
    const link = await this.repo.findByToken(token)
    if (!link) {
      throw new NotFoundException('shared link not found or expired')
    }

    // Check revoked
    if (link.revokedAt) {
      throw new NotFoundException('shared link not found or expired')
    }

    // Check expired
    if (link.expiresAt && link.expiresAt < new Date()) {
      throw new NotFoundException('shared link not found or expired')
    }

    // Fetch meeting (including soft-deleted check)
    const meeting = await this.prisma.meeting.findFirst({
      where: { id: link.meetingId, deletedAt: null },
    })
    if (!meeting) {
      throw new NotFoundException('shared link not found or expired')
    }

    // Fetch latest summary
    const summary = await this.prisma.meetingSummary.findFirst({
      where: { meetingId: meeting.id },
      orderBy: { createdAt: 'desc' },
    })

    // Fetch current transcript
    const version = await this.prisma.transcriptVersion.findFirst({
      where: { meetingId: meeting.id, isCurrent: true },
      include: {
        segments: {
          orderBy: { startMs: 'asc' },
          include: { speaker: true },
        },
      },
    })

    const transcript = version
      ? {
          version_id: version.id,
          segments: version.segments.map((s) => ({
            start_ms: s.startMs,
            end_ms: s.endMs,
            text: s.text,
            speaker_id: s.speakerId ?? null,
            speaker_label: s.speaker?.displayName ?? s.speaker?.label ?? null,
          })),
        }
      : null

    const summaryData = summary
      ? {
          id: summary.id,
          meeting_id: summary.meetingId,
          transcript_version_id: summary.transcriptVersionId,
          summary: summary.summary,
          decisions: summary.decisions,
          action_items: summary.actionItems,
          keywords: summary.keywords,
          is_outdated: summary.isOutdated,
          created_at: summary.createdAt.toISOString(),
          updated_at: summary.updatedAt.toISOString(),
        }
      : null

    return {
      meeting: {
        id: meeting.id,
        title: meeting.title,
        status: meeting.status,
        created_at: meeting.createdAt.toISOString(),
      },
      summary: summaryData,
      transcript,
      permission: link.permission,
    }
  }
}
