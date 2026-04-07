import { z } from 'zod'

export const IdSchema = z.string().uuid()
export type Id = z.infer<typeof IdSchema>

export const TimestampSchema = z.string().datetime()
export type Timestamp = z.infer<typeof TimestampSchema>

export const PaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20)
})
export type PaginationQuery = z.infer<typeof PaginationQuerySchema>

export const PaginationResponseSchema = <T>(itemSchema: z.ZodType<T>) =>
  z.object({
    items: z.array(itemSchema),
    total: z.number().int().nonnegative(),
    page: z.number().int().min(1),
    limit: z.number().int().min(1)
  })

export interface PaginationResponse<T> {
  items: T[]
  total: number
  page: number
  limit: number
}

export const ErrorResponseSchema = z.object({
  code: z.string(),
  message: z.string(),
  request_id: z.string().optional(),
  details: z.unknown().optional()
})
export type ErrorResponse = z.infer<typeof ErrorResponseSchema>
