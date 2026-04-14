import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common'
import { randomUUID } from 'node:crypto'
import type {
  CreateShareLinkRequest,
  ShareLinkResponse,
  SharedMeetingResponse
} from '@meetflow/shared-types'
import { SharesRepository } from './shares.repository'
import { MeetingsRepository } from '../meetings/meetings.repository'
import { TranscriptsRepository } from '../transcripts/transcripts.repository'
import { PrismaService } from '../../prisma/prisma.service'

@Injectable()
export class SharesService {
  constructor(
    private readonly repo: SharesRepository,
    private readonly meetingsRepo: MeetingsRepository,
    private readonly transcriptsRepo: TranscriptsRepository,
    private readonly prisma: PrismaService,
  ) {}

  async createShareLink(
    meetingId: string,
    ownerId: string,
    input: CreateShareLinkRequest
  ): Promise<ShareLinkResponse> {
    const meeting = await this.meetingsRepo.findByIdAndOwner(meetingId, ownerId)
    if (!meeting) throw new NotFoundException(`meeting not found: ${meetingId}`)

    const token = randomUUID().replace(/-/g, '') + randomUUID().replace(/-/g, '')
    const expiresAt = input.expires_in_hours
      ? new Date(Date.now() + input.expires_in_hours * 60 * 60 * 1000)
      : null

    const row = await this.repo.create({
      meetingId,
      token: token.slice(0, 64),
      permission: input.permission ?? 'view',
      expiresAt,
      createdBy: ownerId,
    })

    return SharesRepository.toResponse(row)
  }

  async getShareLinks(
    meetingId: string,
    ownerId: string
  ): Promise<ShareLinkResponse[]> {
    const meeting = await this.meetingsRepo.findByIdAndOwner(meetingId, ownerId)
    if (!meeting) throw new NotFoundException(`meeting not found: ${meetingId}`)

    const rows = await this.repo.findByMeeting(meetingId)
    return rows.map(SharesRepository.toResponse)
  }

  async revokeShareLink(
    linkId: string,
    ownerId: string
  ): Promise<void> {
    const link = await this.repo.findById(linkId)
    if (!link) throw new NotFoundException('share link not found')

    // Only the meeting owner can revoke
    const meeting = await this.meetingsRepo.findByIdAndOwner(link.meetingId, ownerId)
    if (!meeting) throw new ForbiddenException('not authorized to revoke this link')

    await this.repo.revoke(linkId)
  }

  async getSharedMeeting(token: string): Promise<SharedMeetingResponse> {
    const link = await this.repo.findByToken(token)
    if (!link) throw new NotFoundException('share link not found')

    if (link.revokedAt) {
      throw new NotFoundException('share link has been revoked')
    }

    if (link.expiresAt && link.expiresAt < new Date()) {
      throw new NotFoundException('share link has expired')
    }

    const meeting = await this.prisma.meeting.findFirst({
      where: { id: link.meetingId, deletedAt: null }
    })
    if (!meeting) throw new NotFoundException('meeting not found')

    // Get transcript
    const version = await this.transcriptsRepo.findCurrentVersion(link.meetingId)
    const transcript = version ? {
      version_id: version.id,
      segments: version.segments.map(s => ({
        start_ms: s.startMs,
        end_ms: s.endMs,
        text: s.text,
        speaker_label: s.speaker?.displayName ?? s.speaker?.label ?? null,
      })),
    } : null

    // Get latest non-outdated summary
    const summaryRow = await this.prisma.meetingSummary.findFirst({
      where: { meetingId: link.meetingId, isOutdated: false },
      orderBy: { createdAt: 'desc' }
    })
    const summary = summaryRow ? {
      summary: summaryRow.summary,
      decisions: summaryRow.decisions,
      action_items: summaryRow.actionItems,
    } : null

    return {
      id: meeting.id,
      title: meeting.title,
      status: meeting.status,
      language: meeting.language,
      permission: link.permission,
      transcript,
      summary,
    }
  }
}
