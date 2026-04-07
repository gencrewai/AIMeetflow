import { z } from 'zod'
import { IdSchema, TimestampSchema } from './common'

export const SignupRequestSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
  name: z.string().min(1).max(100)
})
export type SignupRequest = z.infer<typeof SignupRequestSchema>

export const LoginRequestSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128)
})
export type LoginRequest = z.infer<typeof LoginRequestSchema>

export const TokenResponseSchema = z.object({
  access_token: z.string(),
  token_type: z.literal('Bearer'),
  expires_in: z.number().int().positive()
})
export type TokenResponse = z.infer<typeof TokenResponseSchema>

export const UserRoleSchema = z.enum(['user', 'admin'])
export type UserRole = z.infer<typeof UserRoleSchema>

export const UserResponseSchema = z.object({
  id: IdSchema,
  email: z.string().email(),
  name: z.string(),
  role: UserRoleSchema,
  created_at: TimestampSchema
})
export type UserResponse = z.infer<typeof UserResponseSchema>
