import { z } from 'zod'

// ---------------------------------------------------------------------------
// F014 — Share link schemas
// ---------------------------------------------------------------------------

export const SharePermissionSchema = z.enum(['view', 'comment'])
export type SharePermission = z.infer<typeof SharePermissionSchema>

export const CreateShareLinkRequestSchema = z.object({
  permission: SharePermissionSchema.default('view'),
  expires_in_days: z.number().int().min(1).max(90).optional(),
})
export type CreateShareLinkRequest = z.infer<typeof CreateShareLinkRequestSchema>

export const ShareLinkResponseSchema = z.object({
  id: z.string().uuid(),
  meeting_id: z.string().uuid(),
  token: z.string(),
  permission: SharePermissionSchema,
  url: z.string(),
  expires_at: z.string().nullable(),
  revoked_at: z.string().nullable(),
  created_at: z.string(),
})
export type ShareLinkResponse = z.infer<typeof ShareLinkResponseSchema>

export const SharedMeetingResponseSchema = z.object({
  meeting: z.object({
    id: z.string().uuid(),
    title: z.string(),
    status: z.string(),
    created_at: z.string(),
  }),
  summary: z.any().nullable(),
  transcript: z.any().nullable(),
  permission: SharePermissionSchema,
})
export type SharedMeetingResponse = z.infer<typeof SharedMeetingResponseSchema>
