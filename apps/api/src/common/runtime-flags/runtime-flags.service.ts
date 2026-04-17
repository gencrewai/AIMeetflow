import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import Redis from 'ioredis'

export const TRANSCRIBE_MODEL_OPTIONS = [
  'whisper-1',
  'gpt-4o-mini-transcribe',
  'gpt-4o-transcribe',
] as const

export type TranscribeModelOption = (typeof TRANSCRIBE_MODEL_OPTIONS)[number]

export interface RealtimeSttConfigState {
  allowed_models: TranscribeModelOption[]
  env_default_model: TranscribeModelOption
  runtime_override_model: TranscribeModelOption | null
  effective_model: TranscribeModelOption
  source: 'env_default' | 'runtime_override'
}

@Injectable()
export class RuntimeFlagsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RuntimeFlagsService.name)
  private readonly redisUrl: string
  private readonly realtimeModelOverrideKey = 'feature_flags:realtime_stt_model'
  private readonly envDefaultRealtimeModel: TranscribeModelOption
  private realtimeModelOverride: TranscribeModelOption | null = null
  private redis: Redis | null = null

  constructor(private readonly config: ConfigService) {
    this.envDefaultRealtimeModel = this.resolveModel(
      this.config.get<string>('OPENAI_REALTIME_TRANSCRIBE_MODEL'),
      'gpt-4o-mini-transcribe',
    )
    this.redisUrl = this.config.get<string>('REDIS_URL') ?? 'redis://localhost:6379'
  }

  async onModuleInit(): Promise<void> {
    const client = new Redis(this.redisUrl, { lazyConnect: true })
    try {
      await client.connect()
      this.redis = client
      await this.loadPersistedRealtimeOverride()
    } catch (err) {
      this.logger.warn(
        `runtime flag redis unavailable; using in-memory/env only (${err instanceof Error ? err.message : String(err)})`,
      )
      try {
        client.disconnect()
      } catch {
        // ignore close errors
      }
      this.redis = null
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (!this.redis) return
    try {
      this.redis.disconnect()
    } finally {
      this.redis = null
    }
  }

  getRealtimeTranscribeModel(): TranscribeModelOption {
    return this.realtimeModelOverride ?? this.envDefaultRealtimeModel
  }

  getRealtimeSttConfigState(): RealtimeSttConfigState {
    const effectiveModel = this.getRealtimeTranscribeModel()
    return {
      allowed_models: [...TRANSCRIBE_MODEL_OPTIONS],
      env_default_model: this.envDefaultRealtimeModel,
      runtime_override_model: this.realtimeModelOverride,
      effective_model: effectiveModel,
      source: this.realtimeModelOverride ? 'runtime_override' : 'env_default',
    }
  }

  async setRealtimeTranscribeModelOverride(model: TranscribeModelOption | null): Promise<RealtimeSttConfigState> {
    this.realtimeModelOverride = model
    await this.persistRealtimeOverride(model)
    return this.getRealtimeSttConfigState()
  }

  private resolveModel(raw: string | undefined, fallback: TranscribeModelOption): TranscribeModelOption {
    if (!raw) return fallback
    if ((TRANSCRIBE_MODEL_OPTIONS as readonly string[]).includes(raw)) {
      return raw as TranscribeModelOption
    }
    return fallback
  }

  private async loadPersistedRealtimeOverride(): Promise<void> {
    if (!this.redis) return
    const raw = await this.redis.get(this.realtimeModelOverrideKey)
    if (!raw) {
      this.realtimeModelOverride = null
      return
    }
    if ((TRANSCRIBE_MODEL_OPTIONS as readonly string[]).includes(raw)) {
      this.realtimeModelOverride = raw as TranscribeModelOption
      this.logger.log(`loaded persisted realtime STT override: ${raw}`)
      return
    }
    this.logger.warn(`ignoring invalid persisted realtime STT model: ${raw}`)
    this.realtimeModelOverride = null
    await this.redis.del(this.realtimeModelOverrideKey)
  }

  private async persistRealtimeOverride(model: TranscribeModelOption | null): Promise<void> {
    if (!this.redis) return
    if (model == null) {
      await this.redis.del(this.realtimeModelOverrideKey)
      return
    }
    await this.redis.set(this.realtimeModelOverrideKey, model)
  }
}
