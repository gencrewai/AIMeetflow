import { z } from 'zod'
import { IdSchema, TimestampSchema, PaginationQuerySchema } from './common'

// ── S12: Admin Dashboard ────────────────────────────────────────────────────

export const AdminUserResponseSchema = z.object({
  id: IdSchema,
  email: z.string().email(),
  name: z.string(),
  role: z.enum(['user', 'admin']),
  created_at: TimestampSchema,
  meeting_count: z.number().int().nonnegative(),
})
export type AdminUserResponse = z.infer<typeof AdminUserResponseSchema>

export const UpdateUserRoleRequestSchema = z.object({
  role: z.enum(['user', 'admin']),
})
export type UpdateUserRoleRequest = z.infer<typeof UpdateUserRoleRequestSchema>

export const AdminJobResponseSchema = z.object({
  id: z.string(),
  queue: z.string(),
  name: z.string(),
  state: z.string(),
  progress: z.number().optional(),
  created_at: z.string().optional(),
  finished_at: z.string().optional(),
  failed_reason: z.string().optional(),
})
export type AdminJobResponse = z.infer<typeof AdminJobResponseSchema>

export const AdminJobQuerySchema = PaginationQuerySchema.extend({
  queue: z.string().optional(),
  state: z.string().optional(),
})
export type AdminJobQuery = z.infer<typeof AdminJobQuerySchema>

export const AuditLogResponseSchema = z.object({
  id: IdSchema,
  user_id: IdSchema.nullable(),
  user_email: z.string().nullable().optional(),
  action: z.string(),
  resource: z.string(),
  resource_id: IdSchema.nullable(),
  metadata: z.unknown().nullable(),
  ip_address: z.string().nullable(),
  created_at: TimestampSchema,
})
export type AuditLogResponse = z.infer<typeof AuditLogResponseSchema>

export const AuditLogQuerySchema = PaginationQuerySchema.extend({
  user_id: IdSchema.optional(),
  action: z.string().optional(),
  resource: z.string().optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
})
export type AuditLogQuery = z.infer<typeof AuditLogQuerySchema>

export const TranscribeModelOptionSchema = z.enum([
  'whisper-1',
  'gpt-4o-mini-transcribe',
  'gpt-4o-transcribe',
])
export type TranscribeModelOption = z.infer<typeof TranscribeModelOptionSchema>

export const AdminRealtimeSttConfigResponseSchema = z.object({
  allowed_models: z.array(TranscribeModelOptionSchema),
  env_default_model: TranscribeModelOptionSchema,
  runtime_override_model: TranscribeModelOptionSchema.nullable(),
  effective_model: TranscribeModelOptionSchema,
  source: z.enum(['env_default', 'runtime_override']),
})
export type AdminRealtimeSttConfigResponse = z.infer<typeof AdminRealtimeSttConfigResponseSchema>

export const UpdateRealtimeSttConfigRequestSchema = z.object({
  model: TranscribeModelOptionSchema.nullable(),
})
export type UpdateRealtimeSttConfigRequest = z.infer<typeof UpdateRealtimeSttConfigRequestSchema>
