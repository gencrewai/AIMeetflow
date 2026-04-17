import { z } from 'zod'
import { IdSchema, TimestampSchema, PaginationQuerySchema } from './common'
import { SpeakerStatusSchema } from './transcript'

export const SpeakerResponseSchema = z.object({
  id: z.string().uuid(),
  meeting_id: z.string().uuid(),
  label: z.string(),
  display_name: z.string().nullable(),
  status: SpeakerStatusSchema,
  created_at: z.string(),
})
export type SpeakerResponse = z.infer<typeof SpeakerResponseSchema>

export const MeetingSummarySchema = z.object({
  id: z.string().uuid(),
  meeting_id: z.string().uuid(),
  transcript_version_id: z.string().uuid(),
  short_summary: z.string().nullable().optional(),
  summary: z.string(),
  decisions: z.array(z.string()),
  action_items: z.array(z.string()),
  is_outdated: z.boolean(),
  created_at: z.string(),
  updated_at: z.string(),
})
export type MeetingSummary = z.infer<typeof MeetingSummarySchema>

export const MeetingStatusSchema = z.enum([
  'draft',
  'recording',
  'uploaded',
  'processing',
  'ready',
  'failed'
])
export type MeetingStatus = z.infer<typeof MeetingStatusSchema>

export const MeetingLanguageSchema = z.enum(['ko', 'en'])
export type MeetingLanguage = z.infer<typeof MeetingLanguageSchema>

export const CreateMeetingRequestSchema = z.object({
  title: z.string().min(1).max(200),
  scheduled_at: TimestampSchema.optional(),
  language: MeetingLanguageSchema.default('ko')
})
export type CreateMeetingRequest = z.infer<typeof CreateMeetingRequestSchema>

export const MeetingResponseSchema = z.object({
  id: IdSchema,
  title: z.string(),
  status: MeetingStatusSchema,
  language: MeetingLanguageSchema,
  owner_id: IdSchema,
  created_at: TimestampSchema,
  updated_at: TimestampSchema,
  scheduled_at: TimestampSchema.nullable()
})
export type MeetingResponse = z.infer<typeof MeetingResponseSchema>

export const UpdateMeetingRequestSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  language: MeetingLanguageSchema.optional()
})
export type UpdateMeetingRequest = z.infer<typeof UpdateMeetingRequestSchema>

export const ListMeetingsQuerySchema = PaginationQuerySchema.extend({
  status: MeetingStatusSchema.optional(),
  q: z.string().optional()
})
export type ListMeetingsQuery = z.infer<typeof ListMeetingsQuerySchema>

// ── S10: Summary editing ────────────────────────────────────────────────────
export const EditSummaryRequestSchema = z.object({
  summary: z.string().min(1),
  decisions: z.array(z.string()),
})
export type EditSummaryRequest = z.infer<typeof EditSummaryRequestSchema>
