import { z } from 'zod'
import { IdSchema, TimestampSchema } from './common'

// ── S9: User Settings ───────────────────────────────────────────────────────

export const UpdateProfileRequestSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  current_password: z.string().optional(),
  new_password: z.string().min(8).max(100).optional(),
}).refine(data => {
  if (data.new_password && !data.current_password) return false
  return true
}, { message: 'current_password required when changing password' })
export type UpdateProfileRequest = z.infer<typeof UpdateProfileRequestSchema>

export const UserProfileResponseSchema = z.object({
  id: IdSchema,
  email: z.string().email(),
  name: z.string(),
  role: z.enum(['user', 'admin']),
  created_at: TimestampSchema,
})
export type UserProfileResponse = z.infer<typeof UserProfileResponseSchema>
