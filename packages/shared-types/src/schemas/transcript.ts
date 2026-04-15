import { z } from 'zod'
import { IdSchema, TimestampSchema } from './common'

export const TranscriptSegmentSchema = z.object({
  id: IdSchema,
  meeting_id: IdSchema,
  version: z.number().int().min(1),
  speaker_id: IdSchema.nullable(),
  speaker_label: z.string().nullable().optional(),
  start_ms: z.number().int().nonnegative(),
  end_ms: z.number().int().positive(),
  text: z.string()
})
export type TranscriptSegment = z.infer<typeof TranscriptSegmentSchema>

export const TranscriptVersionSchema = z.object({
  id: IdSchema,
  meeting_id: IdSchema,
  version: z.number().int().min(1),
  created_at: TimestampSchema,
  edited_by: IdSchema.nullable(),
  is_current: z.boolean()
})
export type TranscriptVersion = z.infer<typeof TranscriptVersionSchema>

export const SpeakerStatusSchema = z.enum(['auto', 'renamed', 'merged'])
export type SpeakerStatus = z.infer<typeof SpeakerStatusSchema>

export const SpeakerSchema = z.object({
  id: IdSchema,
  meeting_id: IdSchema,
  label: z.string(),
  display_name: z.string().nullable(),
  status: SpeakerStatusSchema
})
export type Speaker = z.infer<typeof SpeakerSchema>

// ── S9: Transcript editing ──────────────────────────────────────────────────
export const EditTranscriptSegmentSchema = z.object({
  segment_id: IdSchema,
  text: z.string().min(1)
})
export type EditTranscriptSegment = z.infer<typeof EditTranscriptSegmentSchema>

export const EditTranscriptRequestSchema = z.object({
  segments: z.array(EditTranscriptSegmentSchema).min(1)
})
export type EditTranscriptRequest = z.infer<typeof EditTranscriptRequestSchema>

// ── Realtime transcript persist (record-first flow) ─────────────────────────
// POST /meetings/:id/realtime-transcript — persists the in-browser STT session
// sentences as a new TranscriptVersion so summary/review works identically to
// file-upload flows.
export const RealtimeTranscriptRequestSchema = z.object({
  sentences: z.array(z.string().min(1)).min(1).max(5000)
})
export type RealtimeTranscriptRequest = z.infer<typeof RealtimeTranscriptRequestSchema>
