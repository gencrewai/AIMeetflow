import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit
} from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { QueueEvents } from 'bullmq'
import { Subject, filter, type Observable } from 'rxjs'
import type { AudioStatus } from '@meetflow/shared-types'
import { AudioAssetsRepository } from './audio.repository'
import { MeetingsRepository } from '../meetings/meetings.repository'
import { MeetingsService } from '../meetings/meetings.service'
import { TRANSCRIBE_QUEUE } from './audio.queue'

export interface AudioProgressEvent {
  audioId: string
  jobId: string
  phase: 'active' | 'progress' | 'completed' | 'failed'
  progress?: number
  error?: string
}

/**
 * Listens to BullMQ `transcribe` queue events and fans them out to:
 *   - AudioAsset.status transitions (pending → uploaded → verified / failed)
 *   - A per-audioId SSE stream consumed by AudioController
 *
 * Why QueueEvents (not Worker inside API): the worker process runs separately
 * and owns the actual STT work. This service only observes the queue lifecycle
 * over Redis pub/sub, which is the standard BullMQ cross-process pattern.
 */
@Injectable()
export class AudioEventsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AudioEventsService.name)
  private queueEvents!: QueueEvents
  private readonly stream$ = new Subject<AudioProgressEvent>()
  // jobId → audioAssetId (we tag jobs with audioAssetId on enqueue, but BullMQ
  // event payloads only carry jobId, so we keep a small in-memory map).
  private readonly jobToAsset = new Map<string, string>()

  constructor(
    private readonly config: ConfigService,
    private readonly assets: AudioAssetsRepository,
    private readonly meetings: MeetingsRepository,
    private readonly meetingsService: MeetingsService
  ) {}

  async onModuleInit(): Promise<void> {
    const url = this.config.get<string>('REDIS_URL') ?? 'redis://localhost:6379'
    this.queueEvents = new QueueEvents(TRANSCRIBE_QUEUE, {
      connection: { url } as unknown as Record<string, unknown>
    })
    await this.queueEvents.waitUntilReady()

    this.queueEvents.on('active', ({ jobId }) => {
      void this.handleActive(jobId)
    })
    this.queueEvents.on('progress', ({ jobId, data }) => {
      const progress = typeof data === 'number' ? data : 0
      this.emit(jobId, { phase: 'progress', progress })
    })
    this.queueEvents.on('completed', ({ jobId }) => {
      void this.handleCompleted(jobId)
    })
    this.queueEvents.on('failed', ({ jobId, failedReason }) => {
      void this.handleFailed(jobId, failedReason)
    })

    this.logger.log(`QueueEvents listening on ${TRANSCRIBE_QUEUE}`)
  }

  async onModuleDestroy(): Promise<void> {
    this.stream$.complete()
    if (this.queueEvents) {
      await this.queueEvents.close()
    }
  }

  /** Register a newly-enqueued job so later events can be attributed. */
  register(jobId: string, audioAssetId: string): void {
    this.jobToAsset.set(jobId, audioAssetId)
  }

  /** SSE stream scoped to a single audio asset. */
  streamFor(audioId: string): Observable<AudioProgressEvent> {
    return this.stream$.asObservable().pipe(filter((e) => e.audioId === audioId))
  }

  private async handleActive(jobId: string): Promise<void> {
    const audioId = this.jobToAsset.get(jobId)
    if (!audioId) return
    await this.setStatus(audioId, 'uploaded')
    this.emit(jobId, { phase: 'active' })
  }

  private async handleCompleted(jobId: string): Promise<void> {
    const audioId = this.jobToAsset.get(jobId)
    if (!audioId) return
    await this.setStatus(audioId, 'verified')

    // Transition parent Meeting.status → 'ready' so the frontend (which polls
    // the meeting) can unblock the summary/transcript UI. Wrapped in its own
    // try/catch — audio verify must not fail because of a status update, and
    // a missing/deleted meeting shouldn't crash the queue listener.
    let assetMeetingId: string | null = null
    try {
      const asset = await this.assets.findById(audioId)
      if (asset?.meeting_id) {
        assetMeetingId = asset.meeting_id
        await this.meetings.updateStatus(asset.meeting_id, 'ready')
      }
    } catch (err) {
      this.logger.error(
        `failed to transition Meeting to ready for audio ${audioId}`,
        err instanceof Error ? err.stack : String(err)
      )
    }

    // Phase C1: auto-regenerate summary if this meeting already has one.
    // Skip silently when assetMeetingId is null (prior block already logged the error).
    if (assetMeetingId) {
      try {
        const result = await this.meetingsService.enqueueSummaryIfExists(assetMeetingId)
        if (result.enqueued) {
          this.logger.log(`auto-enqueued summary regenerate for meeting ${assetMeetingId}`)
        }
      } catch (err) {
        this.logger.warn(
          `failed to auto-enqueue summary regenerate for meeting ${assetMeetingId}: ${
            err instanceof Error ? err.message : String(err)
          }`,
        )
      }
    }

    this.emit(jobId, { phase: 'completed', progress: 100 })
    this.jobToAsset.delete(jobId)
  }

  private async handleFailed(jobId: string, reason: string): Promise<void> {
    const audioId = this.jobToAsset.get(jobId)
    if (!audioId) return
    await this.setStatus(audioId, 'failed')
    this.emit(jobId, { phase: 'failed', error: reason })
    this.jobToAsset.delete(jobId)
  }

  private async setStatus(audioId: string, status: AudioStatus): Promise<void> {
    try {
      await this.assets.updateStatus(audioId, status)
    } catch (err) {
      this.logger.error(
        `failed to update AudioAsset ${audioId} status=${status}`,
        err instanceof Error ? err.stack : String(err)
      )
    }
  }

  private emit(jobId: string, partial: Omit<AudioProgressEvent, 'audioId' | 'jobId'>): void {
    const audioId = this.jobToAsset.get(jobId)
    if (!audioId) return
    this.stream$.next({ audioId, jobId, ...partial })
  }
}
