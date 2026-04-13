import { Injectable } from '@nestjs/common'
import type { SearchRequest, SearchResponse, SearchResultItem } from '@meetflow/shared-types'
import { PrismaService } from '../../prisma/prisma.service'

interface RawSearchRow {
  id: string
  meeting_id: string
  meeting_title: string
  type: 'meeting' | 'transcript' | 'summary'
  snippet: string
  rank: number
  created_at: Date
}

/**
 * Search service — owner-scoped PostgreSQL FTS with ILIKE fallback for Korean.
 *
 * Uses $queryRawUnsafe only with parameterized queries to prevent SQL injection.
 * The search_vector columns are GENERATED ALWAYS STORED, so no manual sync needed.
 */
@Injectable()
export class SearchService {
  constructor(private readonly prisma: PrismaService) {}

  async search(ownerId: string, input: SearchRequest): Promise<SearchResponse> {
    const { q, type, from, to, page, limit } = input
    const offset = (page - 1) * limit
    const tsQuery = q.split(/\s+/).filter(Boolean).join(' & ')

    const conditions: string[] = []
    const params: unknown[] = []
    let paramIdx = 1

    // Owner filter is always applied
    conditions.push(`m.owner_id = $${paramIdx}`)
    params.push(ownerId)
    paramIdx++

    // Soft-delete filter
    conditions.push(`m.deleted_at IS NULL`)

    // Date filters
    if (from) {
      conditions.push(`m.created_at >= $${paramIdx}::timestamptz`)
      params.push(from)
      paramIdx++
    }
    if (to) {
      conditions.push(`m.created_at <= $${paramIdx}::timestamptz`)
      params.push(to)
      paramIdx++
    }

    const whereClause = conditions.join(' AND ')

    // Build type-specific subqueries using ILIKE for Korean + ts_rank for any tsvector hits
    const searchParam = `$${paramIdx}`
    params.push(`%${q}%`)
    paramIdx++

    const tsParam = `$${paramIdx}`
    params.push(tsQuery)
    paramIdx++

    const subqueries: string[] = []

    if (type === 'all' || type === 'meetings') {
      subqueries.push(`
        SELECT m.id, m.id AS meeting_id, m.title AS meeting_title,
               'meeting'::text AS type,
               LEFT(m.title, 200) AS snippet,
               CASE WHEN m.search_vector IS NOT NULL
                    THEN ts_rank(m.search_vector, to_tsquery('simple', ${tsParam}))
                    ELSE 0 END AS rank,
               m.created_at
        FROM meetings m
        WHERE ${whereClause}
          AND (m.title ILIKE ${searchParam}
               OR (m.search_vector IS NOT NULL AND m.search_vector @@ to_tsquery('simple', ${tsParam})))
      `)
    }

    if (type === 'all' || type === 'transcripts') {
      subqueries.push(`
        SELECT ts.id, ts.meeting_id, m.title AS meeting_title,
               'transcript'::text AS type,
               LEFT(ts.text, 200) AS snippet,
               CASE WHEN ts.search_vector IS NOT NULL
                    THEN ts_rank(ts.search_vector, to_tsquery('simple', ${tsParam}))
                    ELSE 0 END AS rank,
               ts.created_at
        FROM transcript_segments ts
        JOIN meetings m ON m.id = ts.meeting_id
        JOIN transcript_versions tv ON tv.id = ts.version_id AND tv.is_current = true
        WHERE ${whereClause}
          AND (ts.text ILIKE ${searchParam}
               OR (ts.search_vector IS NOT NULL AND ts.search_vector @@ to_tsquery('simple', ${tsParam})))
      `)
    }

    if (type === 'all' || type === 'summaries') {
      subqueries.push(`
        SELECT ms.id, ms.meeting_id, m.title AS meeting_title,
               'summary'::text AS type,
               LEFT(ms.summary, 200) AS snippet,
               CASE WHEN ms.search_vector IS NOT NULL
                    THEN ts_rank(ms.search_vector, to_tsquery('simple', ${tsParam}))
                    ELSE 0 END AS rank,
               ms.created_at
        FROM meeting_summaries ms
        JOIN meetings m ON m.id = ms.meeting_id
        WHERE ${whereClause}
          AND (ms.summary ILIKE ${searchParam}
               OR (ms.search_vector IS NOT NULL AND ms.search_vector @@ to_tsquery('simple', ${tsParam})))
      `)
    }

    if (subqueries.length === 0) {
      return { items: [], total: 0, page, limit }
    }

    const unionQuery = subqueries.join(' UNION ALL ')

    // Count total
    const countQuery = `SELECT COUNT(*) as total FROM (${unionQuery}) sub`
    const countResult = await this.prisma.$queryRawUnsafe<[{ total: bigint }]>(
      countQuery,
      ...params
    )
    const total = Number(countResult[0]?.total ?? 0)

    if (total === 0) {
      return { items: [], total: 0, page, limit }
    }

    // Fetch paginated results
    const limitParam = `$${paramIdx}`
    params.push(limit)
    paramIdx++

    const offsetParam = `$${paramIdx}`
    params.push(offset)

    const dataQuery = `
      SELECT * FROM (${unionQuery}) sub
      ORDER BY rank DESC, created_at DESC
      LIMIT ${limitParam} OFFSET ${offsetParam}
    `

    const rows = await this.prisma.$queryRawUnsafe<RawSearchRow[]>(
      dataQuery,
      ...params
    )

    const items: SearchResultItem[] = rows.map(row => ({
      id: row.id,
      meeting_id: row.meeting_id,
      meeting_title: row.meeting_title,
      type: row.type,
      snippet: row.snippet,
      rank: Number(row.rank),
      created_at: row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at),
    }))

    return { items, total, page, limit }
  }
}
