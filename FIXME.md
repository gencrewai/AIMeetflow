# FIXME — meetflow backlog

> Tracker for known limitations / S2+ work / soft warnings deferred from earlier waves.
> Format: severity (HIGH/MED/LOW), area, description, source.
> Severity guide:
>   🔴 HIGH — broken functionality / security
>   🟠 MED  — quality / drift
>   🟡 LOW  — polish / documentation

---

## S1 Wave 3 reviewer findings (deferred to S2)

### 🟠 [MED] api — no rate limiting middleware ✅ [FIXED in S6]
- Source: `apps/api/src/main.ts`
- `@nestjs/throttler` is not in dependencies and there is no app-level guard.
- STRIDE DoS column flagged this as the only soft-warn for S1 review.
- **S2 action**: add `@nestjs/throttler`, configure global guard with `RATE_LIMIT_TTL_SECONDS` / `RATE_LIMIT_MAX` env vars.
- **Fixed**: ThrottlerModule.forRootAsync + APP_GUARD in app.module.ts (S6)

### 🟠 [MED] api — log levels not gated by NODE_ENV ✅ [FIXED in S6]
- Source: `apps/api/src/main.ts:18`
- `logger: ['log', 'warn', 'error', 'debug', 'verbose']` enables verbose+debug unconditionally.
- An existing comment already calls out the eventual pino migration; gating by `NODE_ENV` is the simpler intermediate fix.
- **S2 action**: switch to `process.env.NODE_ENV === 'production' ? ['error','warn','log'] : [...]`, or migrate to pino during the observability slice.
- **Fixed**: isProduction gate applied in main.ts bootstrap (S6)

### 🟡 [LOW] web — hardcoded UI text in pages ✅ [FIXED in S6]
- Source: `apps/web/src/pages/LoginPage.tsx`, `apps/web/src/pages/MeetingsPage.tsx`
- Strings like "Sign in to meetflow", "No meetings yet" are inline.
- CLAUDE.md `02-code` says "use `constants/` or i18n keys".
- **S2 action**: introduce `apps/web/src/constants/strings.ts` (or i18n setup) before adding a 3rd page.
- **Fixed**: `apps/web/src/constants/strings.ts` introduced; all 3 pages updated (S6)

### 🟡 [LOW] web — MeetingSummary local interface duplicates shared schema ✅ [FIXED in S6]
- Source: `apps/web/src/pages/MeetingsPage.tsx:3-6`
- Local `MeetingSummary` interface mirrors `MeetingResponse` from `@meetflow/shared-types`.
- **S2 action**: when `fetchMeetings()` is wired, remove the local interface and use the shared type directly.
- **Fixed**: MeetingsPage already uses `MeetingResponse` from shared-types; confirmed no local interface (S6 verified)

### 🟡 [LOW] infra — local-dev MinIO credentials in compose
- Source: `infra/compose/docker-compose.yml` lines 10, 48
- Literal credentials embedded: `meetflow-local` / `meetflow-local-secret-change-me`.
- Conventional for local-only compose (and the secret literally contains `change-me`), but production compose must source from env.
- **S2 action**: split `docker-compose.yml` into `docker-compose.local.yml` (literals OK) and `docker-compose.prod.yml` (env-only) when production deploy slice begins.

---

## Backlog from earlier work

### 🟠 [MED] G007 — implement real PII masking in PiiSanitizerService ✅ [FIXED in S6]
- Source: `apps/api/src/common/pii-sanitizer/pii-sanitizer.service.ts`, `apps/worker/src/common/pii-sanitizer/pii-sanitizer.service.ts`
- S1 stub returns input unchanged. The architectural barrier is in place; only the masking logic is missing.
- **S2 action**: regex-based masking for email, phone numbers, KR resident-ids, names. Cover both api and worker copies (or extract into shared package).
- **Fixed**: EMAIL/PHONE/RRN regex masking implemented in both api and worker copies (S6)

---

## PR #15 reviewer SUGGEST items (Phase D — deferred 2026-04-15)

### 🟠 [MED] db — MeetingSummary missing `@@unique([meetingId, transcriptVersionId])`
- Source: `apps/api/prisma/schema.prisma` — `MeetingSummary` model
- `summarize.service.ts` uses tx-wrapped findFirst + update/create to close TOCTOU; a true `@@unique` would let us use Prisma `upsert` atomically.
- **Action**: add composite unique + Prisma migration. R1 — requires migration, defer until next schema change batch.

### 🟡 [LOW] web — meeting-detail tab a11y (role=tablist/tab, keyboard nav)
- Source: `apps/web/src/pages/MeetingDetailPage.tsx` `.tab-bar` block
- Current tabs are plain `<button>` with click handlers; no `role="tablist"`, no arrow-key navigation, no `aria-selected`.
- **Action**: add ARIA attributes + arrow-key handlers. Low risk, purely additive.

### 🟡 [LOW] web — Sidebar collapse toggle missing `aria-label`
- Source: `apps/web/src/components/Sidebar.tsx` (collapse/expand buttons)
- Toggle buttons render icon-only content; screen readers get no context.
- **Action**: add `aria-label="사이드바 접기" | "사이드바 펼치기"` and `aria-expanded`.

### 🟡 [LOW] web — recording tooltip copy distinguishes connecting vs recording
- Source: `apps/web/src/pages/MeetingDetailPage.tsx` tab lock block (L740+)
- Current tooltip says the same thing for both `connecting` and `recording` states.
- **Action**: branch copy based on `rt.connecting` vs `rt.recording`.

### 🟡 [LOW] web — title input should enforce `maxLength=200`
- Source: `apps/web/src/pages/MeetingDetailPage.tsx` title input
- API-side validation exists in shared-types schemas, but browser-side limit would prevent accidental long paste.
- **Action**: add `maxLength={200}` on the `<input>`.

### 🟡 [LOW] web — reset activeTab when meeting id changes
- Source: `apps/web/src/pages/MeetingDetailPage.tsx`
- Navigating from meeting A's "summary" tab to meeting B keeps `activeTab='summary'` — not a bug but UX inconsistency if meeting B has no summary yet.
- **Action**: `useEffect(() => setActiveTab('transcript'), [meetingId])`.

### 🟡 [LOW] web — ThemeContext token refactor via map
- Source: `apps/web/src/contexts/ThemeContext.tsx` `applyTheme`
- `applyTheme('light')` and the dark reset branch duplicate the full token set line-by-line. Map-based refactor (`{ bg: '#...', e1: '#...' }` → loop `setProperty`) removes the parallel-maintenance hazard exposed during Phase D.1.
- **Action**: extract `LIGHT_TOKENS` / `DARK_TOKENS` constants, iterate with `Object.entries`.
