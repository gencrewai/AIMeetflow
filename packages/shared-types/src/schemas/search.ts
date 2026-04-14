import { z } from 'zod'
import { IdSchema, PaginationQuerySchema } from './common'

// ── S11: Full-Text Search ───────────────────────────────────────────────────

export const SearchTypeSchema = z.enum(['all', 'meetings', 'transcripts', 'summaries'])
export type SearchType = z.infer<typeof SearchTypeSchema>

export const SearchRequestSchema = PaginationQuerySchema.extend({
  q: z.string().min(1).max(200),
  type: SearchTypeSchema.default('all'),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
})
export type SearchRequest = z.infer<typeof SearchRequestSchema>

export const SearchResultItemSchema = z.object({
  id: IdSchema,
  meeting_id: IdSchema,
  meeting_title: z.string(),
  type: z.enum(['meeting', 'transcript', 'summary']),
  snippet: z.string(),
  rank: z.number(),
  created_at: z.string(),
})
export type SearchResultItem = z.infer<typeof SearchResultItemSchema>

export const SearchResponseSchema = z.object({
  items: z.array(SearchResultItemSchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().min(1),
  limit: z.number().int().min(1),
})
export type SearchResponse = z.infer<typeof SearchResponseSchema>
