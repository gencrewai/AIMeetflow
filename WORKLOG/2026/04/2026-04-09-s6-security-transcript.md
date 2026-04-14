# 2026-04-09
#api #worker #web #security #prisma #transcript #pii

## S6 — Security Hardening + Transcript Persistence

### Commit: 01b5c94

**Step 1 — main.ts security patch**
- NODE_ENV-gated log levels: production = `['error','warn','log']`, dev = full verbose
- `@nestjs/throttler ^6.2.1` added to api package.json
- `ThrottlerModule.forRootAsync` + global `APP_GUARD` in app.module.ts
- Config reads `RATE_LIMIT_TTL_SECONDS` / `RATE_LIMIT_MAX` from env (already in .env.example)

**Step 2 — G007 PII masking**
- EMAIL / PHONE (KR) / RRN regex implemented in both `apps/api` and `apps/worker` PiiSanitizerService
- Replaced S1 pass-through stubs

**Step 3 — Prisma schema + migration**
- Added `SpeakerStatus` enum + `Speaker`, `TranscriptVersion`, `TranscriptSegment` models
- `Meeting` model extended with 3 back-relations
- Manual migration SQL: `apps/api/prisma/migrations/20260409000000_add_transcript_tables/migration.sql`
- `prisma generate` run to update generated client

**Step 4 — API TranscriptsModule**
- `apps/api/src/modules/transcripts/transcripts.repository.ts`: createVersion, createSegments, findCurrentVersion
- `apps/api/src/modules/transcripts/transcripts.module.ts`: exports TranscriptsRepository
- Imported into AppModule

**Step 5 — Worker TranscriptRepository + TranscribeService**
- `apps/worker/src/prisma/prisma.service.ts` + `prisma.module.ts`: standalone Prisma for worker
- `apps/worker/src/repositories/transcript.repository.ts`: createVersion, createSegments
- `TranscribeService`: resolved FIXME(S5) ×2 — persists STT result + enqueues diarize with transcriptVersionId
- `DiarizeJobData.transcriptVersionId` added (optional)
- `@prisma/client` + `prisma` added to worker package.json

**Step 6 — Web constants**
- `apps/web/src/constants/strings.ts`: all UI text for 3 pages
- LoginPage, MeetingsPage, MeetingDetailPage: inline strings replaced with STRINGS.*

**Step 7 — FIXME.md**
- 5 items marked ✅ [FIXED in S6]: rate limiting, log levels, hardcoded UI text, MeetingSummary interface, G007 PII masking

**Result**: `pnpm -r typecheck` — 4 packages PASS, 0 errors

---

## S6 Reviewer Fix — Commit: 4c87be4

**CRITICAL fixes**
- `schema.prisma`: `@@index([speakerId])` added to `TranscriptSegment` (FK index mandatory per 02-code)
- `migration.sql`: `transcript_segments_speaker_id_idx` + `transcript_versions_edited_by_idx` DDL added
- `transcribe.service.ts`: `PiiSanitizerService` injected; all segment `text` values pass through `piiSanitizer.sanitize()` before DB persist

**WARN fixes**
- `transcript.repository.ts`: `createVersion()` now queries `max(version)+1` instead of hardcoded `1`
- `schema.prisma`: `@@index([editedBy])` added to `TranscriptVersion`
- `strings.ts`: `signup` section added with 10 string constants
- `SignupPage.tsx`: all inline strings replaced with `STRINGS.signup.*`
- `MeetingDetailPage.tsx`: SSE `?access_token=` URL security trade-off documented with TODO(S8)

**Result**: `pnpm -r typecheck` — 4 packages PASS, 0 errors
