import { Inject, Injectable, Logger } from '@nestjs/common'
import type {
  RequestUploadUrl,
  UploadUrlResponse
} from '@meetflow/shared-types'
import {
  STORAGE_PROVIDER,
  type StorageProvider
} from '../../common/storage/storage.provider'

/**
 * Audio service — orchestrates upload URL minting, transcription job kickoff,
 * and SSE progress fan-out.
 *
 * S1: stubbed. S2 will:
 *   - generate presigned URLs via the injected StorageProvider
 *   - enqueue BullMQ jobs for transcription
 *   - subscribe to job progress events from Redis pub/sub for the SSE stream
 */
@Injectable()
export class AudioService {
  private readonly logger = new Logger(AudioService.name)

  constructor(
    @Inject(STORAGE_PROVIDER) private readonly storage: StorageProvider
  ) {
    // S1: keep DI wiring live so S2 only needs to add real getUploadUrl calls.
    // The void reference satisfies noUnusedLocals without disabling the rule.
    void this.storage
  }

  async createUploadUrl(input: RequestUploadUrl): Promise<UploadUrlResponse> {
    const storageKey = `audio/${input.meeting_id}/${Date.now()}.webm`
    // FIXME(S2): call this.storage.getUploadUrl once MinioProvider is wired
    this.logger.log(
      `stub createUploadUrl meeting=${input.meeting_id} size=${input.size_bytes}`
    )
    return {
      upload_url: `https://stub.local/upload/${storageKey}`,
      storage_key: storageKey,
      expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString()
    }
  }

  async startTranscription(audioId: string): Promise<{ jobId: string }> {
    // FIXME(S2): enqueue 'transcribe' job into BullMQ via @nestjs/bullmq
    this.logger.log(`stub startTranscription audioId=${audioId}`)
    return { jobId: `stub-job-${audioId}` }
  }
}
