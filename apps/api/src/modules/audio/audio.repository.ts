import { Injectable } from '@nestjs/common'
import { type AudioAsset as PrismaAudioAsset } from '@prisma/client'
import type { AudioAssetResponse, AudioStatus } from '@meetflow/shared-types'
import { PrismaService } from '../../prisma/prisma.service'

/**
 * AudioAsset repository — Prisma-backed persistence for the AudioAsset aggregate.
 *
 * Per 02-code: controllers must never call PrismaClient directly. Ownership
 * checks live in the service layer (via MeetingsRepository.findByIdAndOwner).
 */
@Injectable()
export class AudioAssetsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: {
    meetingId: string
    storageKey: string
    contentType: string
    sizeBytes: number
  }): Promise<AudioAssetResponse> {
    const row = await this.prisma.audioAsset.create({
      data: {
        meetingId: input.meetingId,
        storageKey: input.storageKey,
        contentType: input.contentType,
        sizeBytes: BigInt(input.sizeBytes)
      }
    })
    return this.toResponse(row)
  }

  async findById(id: string): Promise<AudioAssetResponse | null> {
    const row = await this.prisma.audioAsset.findUnique({ where: { id } })
    return row ? this.toResponse(row) : null
  }

  async updateStatus(id: string, status: AudioStatus): Promise<void> {
    await this.prisma.audioAsset.update({ where: { id }, data: { status } })
  }

  private toResponse(row: PrismaAudioAsset): AudioAssetResponse {
    return {
      id: row.id,
      meeting_id: row.meetingId,
      storage_key: row.storageKey,
      content_type: row.contentType as AudioAssetResponse['content_type'],
      size_bytes: Number(row.sizeBytes),
      duration_ms: row.durationMs,
      status: row.status,
      created_at: row.createdAt.toISOString()
    }
  }
}
