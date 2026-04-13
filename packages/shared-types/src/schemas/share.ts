import { z } from 'zod'
import { IdSchema, TimestampSchema } from './common'

// ── S10: Share Links ────────────────────────────────────────────────────────

export const SharePermissionSchema = z.enum(['view', 'comment'])
export type SharePermission = z.infer<typeof SharePermissionSchema>

export const CreateShareLinkRequestSchema = z.object({
  permission: SharePermissionSchema.default('view'),
  expires_in_hours: z.number().int().min(1).max(720).optional(),
})
export type CreateShareLinkRequest = z.infer<typeof CreateShareLinkRequestSchema>

export const ShareLinkResponseSchema = z.object({
  id: IdSchema,
  meeting_id: IdSchema,
  token: z.string(),
  permission: SharePermissionSchema,
  expires_at: TimestampSchema.nullable(),
  revoked_at: TimestampSchema.nullable(),
  created_by: IdSchema,
  created_at: TimestampSchema,
})
export type ShareLinkResponse = z.infer<typeof ShareLinkResponseSchema>

export const SharedMeetingResponseSchema = z.object({
  id: IdSchema,
  title: z.string(),
  status: z.string(),
  language: z.string(),
  permission: SharePermissionSchema,
  transcript: z.object({
    version_id: IdSchema,
    segments: z.array(z.object({
      start_ms: z.number(),
      end_ms: z.number(),
      text: z.string(),
      speaker_label: z.string().nullable(),
    })),
  }).nullable(),
  summary: z.object({
    summary: z.string(),
    decisions: z.array(z.string()),
    action_items: z.array(z.string()),
  }).nullable(),
})
export type SharedMeetingResponse = z.infer<typeof SharedMeetingResponseSchema>
