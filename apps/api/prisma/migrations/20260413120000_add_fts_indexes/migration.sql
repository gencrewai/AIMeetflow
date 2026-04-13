-- S11: Full-Text Search indexes using PostgreSQL tsvector
-- These are GENERATED ALWAYS STORED columns — no manual sync needed.

-- tsvector GENERATED ALWAYS columns
ALTER TABLE meetings ADD COLUMN IF NOT EXISTS search_vector tsvector
  GENERATED ALWAYS AS (to_tsvector('simple', coalesce(title, ''))) STORED;
ALTER TABLE transcript_segments ADD COLUMN IF NOT EXISTS search_vector tsvector
  GENERATED ALWAYS AS (to_tsvector('simple', coalesce(text, ''))) STORED;
ALTER TABLE meeting_summaries ADD COLUMN IF NOT EXISTS search_vector tsvector
  GENERATED ALWAYS AS (to_tsvector('simple', coalesce(summary, ''))) STORED;

-- GIN indexes for efficient full-text search
CREATE INDEX IF NOT EXISTS idx_meetings_search ON meetings USING gin(search_vector);
CREATE INDEX IF NOT EXISTS idx_transcript_segments_search ON transcript_segments USING gin(search_vector);
CREATE INDEX IF NOT EXISTS idx_meeting_summaries_search ON meeting_summaries USING gin(search_vector);
