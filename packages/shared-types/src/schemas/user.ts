import { z } from 'zod'
import { IdSchema, TimestampSchema } from './common'
import { UserRoleSchema } from './auth'

export const UpdateProfileRequestSchema = z.object({
  name: z.string().min(1).max(100).trim().optional(),
  current_password: z.string().min(8).optional(),
  new_password: z.string().min(8).optional(),
}).refine(
  (data) => {
    if (data.new_password && !data.current_password) return false
    return true
  },
  { message: 'current_password is required when changing password' }
)
export type UpdateProfileRequest = z.infer<typeof UpdateProfileRequestSchema>

export const UserProfileResponseSchema = z.object({
  id: IdSchema,
  email: z.string().email(),
  name: z.string(),
  role: UserRoleSchema,
  created_at: TimestampSchema,
})
export type UserProfileResponse = z.infer<typeof UserProfileResponseSchema>
