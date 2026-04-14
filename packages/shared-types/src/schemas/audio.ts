import { z } from 'zod'
import { IdSchema, TimestampSchema } from './common'

export const MAX_AUDIO_SIZE_BYTES = 500 * 1024 * 1024

export const AudioMimeSchema = z.enum([
  'audio/webm',
  'audio/wav',
  'audio/mp3',
  'audio/mpeg',
  'audio/m4a',
  'audio/x-m4a'
])
export type AudioMime = z.infer<typeof AudioMimeSchema>

export const AudioStatusSchema = z.enum(['pending', 'uploaded', 'verified', 'failed'])
export type AudioStatus = z.infer<typeof AudioStatusSchema>

export const RequestUploadUrlSchema = z.object({
  meeting_id: IdSchema,
  content_type: AudioMimeSchema,
  size_bytes: z.number().int().positive().max(MAX_AUDIO_SIZE_BYTES)
})
export type RequestUploadUrl = z.infer<typeof RequestUploadUrlSchema>

export const UploadUrlResponseSchema = z.object({
  audio_asset_id: IdSchema,
  upload_url: z.string().url(),
  storage_key: z.string(),
  expires_at: TimestampSchema
})
export type UploadUrlResponse = z.infer<typeof UploadUrlResponseSchema>

export const AudioAssetResponseSchema = z.object({
  id: IdSchema,
  meeting_id: IdSchema,
  storage_key: z.string(),
  content_type: AudioMimeSchema,
  size_bytes: z.number().int().positive(),
  duration_ms: z.number().int().nonnegative().nullable(),
  status: AudioStatusSchema,
  created_at: TimestampSchema
})
export type AudioAssetResponse = z.infer<typeof AudioAssetResponseSchema>
