import {
  BadGatewayException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException
} from '@nestjs/common'
import { InjectQueue } from '@nestjs/bullmq'
import type { Queue } from 'bullmq'
import type {
  AudioAssetResponse,
  RequestUploadUrl,
  UploadUrlResponse
} from '@meetflow/shared-types'
import {
  STORAGE_PROVIDER,
  type StorageProvider
} from '../../common/storage/storage.provider'
import { audioExtFromMime } from '../../common/mime/audio-ext'
import { AudioAssetsRepository } from './audio.repository'
import { MeetingsRepository } from '../meetings/meetings.repository'
import { AudioEventsService } from './audio.events.service'
import { TRANSCRIBE_QUEUE, type TranscribeJobData } from './audio.queue'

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
    private readonly meetings: MeetingsRepository,
    private readonly events: AudioEventsService,
    @InjectQueue(TRANSCRIBE_QUEUE) private readonly transcribeQueue: Queue<TranscribeJobData>
  ) {}

  async createUploadUrl(
    ownerId: string,
    input: RequestUploadUrl
  ): Promise<UploadUrlResponse> {
    const meeting = await this.meetings.findByIdAndOwner(input.meeting_id, ownerId)
    if (!meeting) {
      throw new NotFoundException('meeting not found')
    }

    const storageKey = `audio/${input.meeting_id}/${Date.now()}${audioExtFromMime(input.content_type)}`
    const uploadUrl = await this.storage.getUploadUrl(
      storageKey,
      input.content_type,
      UPLOAD_URL_TTL_SECONDS
    )

    const asset = await this.assets.create({
      meetingId: input.meeting_id,
      storageKey,
      contentType: input.content_type,
      sizeBytes: input.size_bytes
    })

    this.logger.log(
      `createUploadUrl meeting=${input.meeting_id} owner=${ownerId} size=${input.size_bytes} audioId=${asset.id}`
    )

    return {
      audio_asset_id: asset.id,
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

  /**
   * Server-side proxy upload — receives audio bytes from the API request body
   * and PUTs them directly to object storage. Used as a CORS-safe alternative
   * to presigned PUT URLs (MinIO does not send Access-Control-Allow-Origin by default).
   */
  async proxyUpload(
    ownerId: string,
    audioId: string,
    buffer: Buffer,
    contentType: string
  ): Promise<void> {
    this.logger.log(`proxyUpload start audioId=${audioId} bytes=${buffer.length} contentType=${contentType}`)
    if (buffer.length === 0) {
      throw new BadGatewayException({
        code: 'EMPTY_UPLOAD_BODY',
        message: '업로드 본문이 비어 있습니다'
      })
    }
    const asset = await this.getAssetForOwner(audioId, ownerId)
    try {
      await this.storage.uploadBuffer(asset.storage_key, buffer, contentType)
    } catch (err) {
      this.logger.error(
        `storage upload failed audioId=${audioId}: ${(err as Error).message}`,
        err instanceof Error ? err.stack : undefined
      )
      throw new BadGatewayException({
        code: 'STORAGE_UPLOAD_FAILED',
        message: '오디오 저장소에 업로드하지 못했습니다'
      })
    }
    this.logger.log(`proxyUpload done audioId=${audioId} bytes=${buffer.length}`)
  }

  async startTranscription(
    audioId: string,
    ownerId: string
  ): Promise<{ jobId: string }> {
    const asset = await this.getAssetForOwner(audioId, ownerId)
    const meeting = await this.meetings.findByIdAndOwner(asset.meeting_id, ownerId)
    // meeting presence already verified by getAssetForOwner, but TS narrow.
    if (!meeting) throw new NotFoundException('meeting not found')

    let job
    try {
      job = await this.transcribeQueue.add(
        'transcribe',
        {
          audioAssetId: asset.id,
          storageKey: asset.storage_key,
          meetingId: asset.meeting_id,
          userId: ownerId,
          language: meeting.language
        },
        {
          removeOnComplete: { age: 3600, count: 100 },
          removeOnFail: { age: 24 * 3600 },
          attempts: 3,
          backoff: { type: 'exponential', delay: 5000 },
        }
      )
    } catch (err) {
      this.logger.error(
        `transcribe enqueue failed audioId=${asset.id}: ${(err as Error).message}`,
        err instanceof Error ? err.stack : undefined
      )
      throw new ServiceUnavailableException({
        code: 'TRANSCRIBE_ENQUEUE_FAILED',
        message: '전사 작업 시작에 실패했습니다'
      })
    }
    if (!job.id) {
      this.logger.error(`BullMQ returned no job id audioId=${asset.id}`)
      throw new ServiceUnavailableException({
        code: 'TRANSCRIBE_ENQUEUE_FAILED',
        message: '전사 작업 시작에 실패했습니다'
      })
    }
    this.events.register(job.id, asset.id)
    this.logger.log(`enqueued transcribe jobId=${job.id} audioId=${asset.id}`)
    return { jobId: job.id }
  }
}
