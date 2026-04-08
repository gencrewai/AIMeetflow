import {
  Inject,
  Injectable,
  Logger,
  NotFoundException
} from '@nestjs/common'
import type {
  AudioAssetResponse,
  RequestUploadUrl,
  UploadUrlResponse
} from '@meetflow/shared-types'
import {
  STORAGE_PROVIDER,
  type StorageProvider
} from '../../common/storage/storage.provider'
import { AudioAssetsRepository } from './audio.repository'
import { MeetingsRepository } from '../meetings/meetings.repository'

const UPLOAD_URL_TTL_SECONDS = 15 * 60

/**
 * Audio service — orchestrates upload URL minting, transcription job kickoff,
 * and SSE progress fan-out.
 *
 * Ownership: every mutation must pass through a meeting-ownership check
 * (MeetingsRepository.findByIdAndOwner) — the controller never accesses the
 * meetings table directly. Ownership failure returns NotFoundException so we
 * don't leak existence of meetings owned by other users.
 */
@Injectable()
export class AudioService {
  private readonly logger = new Logger(AudioService.name)

  constructor(
    @Inject(STORAGE_PROVIDER) private readonly storage: StorageProvider,
    private readonly assets: AudioAssetsRepository,
    private readonly meetings: MeetingsRepository
  ) {}

  async createUploadUrl(
    ownerId: string,
    input: RequestUploadUrl
  ): Promise<UploadUrlResponse> {
    const meeting = await this.meetings.findByIdAndOwner(input.meeting_id, ownerId)
    if (!meeting) {
      throw new NotFoundException('meeting not found')
    }

    const storageKey = `audio/${input.meeting_id}/${Date.now()}.webm`
    const uploadUrl = await this.storage.getUploadUrl(
      storageKey,
      input.content_type,
      UPLOAD_URL_TTL_SECONDS
    )

    await this.assets.create({
      meetingId: input.meeting_id,
      storageKey,
      contentType: input.content_type,
      sizeBytes: input.size_bytes
    })

    this.logger.log(
      `createUploadUrl meeting=${input.meeting_id} owner=${ownerId} size=${input.size_bytes}`
    )

    return {
      upload_url: uploadUrl,
      storage_key: storageKey,
      expires_at: new Date(Date.now() + UPLOAD_URL_TTL_SECONDS * 1000).toISOString()
    }
  }

  async getAssetForOwner(
    audioId: string,
    ownerId: string
  ): Promise<AudioAssetResponse> {
    const asset = await this.assets.findById(audioId)
    if (!asset) {
      throw new NotFoundException('audio asset not found')
    }
    const meeting = await this.meetings.findByIdAndOwner(asset.meeting_id, ownerId)
    if (!meeting) {
      throw new NotFoundException('audio asset not found')
    }
    return asset
  }

  async startTranscription(
    audioId: string,
    ownerId: string
  ): Promise<{ jobId: string }> {
    await this.getAssetForOwner(audioId, ownerId)
    // FIXME(S4): enqueue 'transcribe' job into BullMQ via @nestjs/bullmq
    this.logger.log(`stub startTranscription audioId=${audioId}`)
    return { jobId: `stub-job-${audioId}` }
  }
}
