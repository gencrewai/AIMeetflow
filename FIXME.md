# FIXME — meetflow backlog

> Tracker for known limitations / S2+ work / soft warnings deferred from earlier waves.
> Format: severity (HIGH/MED/LOW), area, description, source.
> Severity guide:
>   🔴 HIGH — broken functionality / security
>   🟠 MED  — quality / drift
>   🟡 LOW  — polish / documentation

---

## S1 Wave 3 reviewer findings (deferred to S2)

### ✅ [DONE] api — rate limiting (PR #4)
~~no rate limiting middleware~~ — closed 2026-04-08 via @nestjs/throttler global guard.

### 🟠 [MED] api — no rate limiting middleware (HISTORICAL)
- Source: `apps/api/src/main.ts`
- `@nestjs/throttler` is not in dependencies and there is no app-level guard.
- STRIDE DoS column flagged this as the only soft-warn for S1 review.
- **S2 action**: add `@nestjs/throttler`, configure global guard with `RATE_LIMIT_TTL_SECONDS` / `RATE_LIMIT_MAX` env vars.

### ✅ [DONE] api — log levels gated by NODE_ENV (PR #4)

### 🟠 [MED] api — log levels not gated by NODE_ENV (HISTORICAL)
- Source: `apps/api/src/main.ts:18`
- `logger: ['log', 'warn', 'error', 'debug', 'verbose']` enables verbose+debug unconditionally.
- An existing comment already calls out the eventual pino migration; gating by `NODE_ENV` is the simpler intermediate fix.
- **S2 action**: switch to `process.env.NODE_ENV === 'production' ? ['error','warn','log'] : [...]`, or migrate to pino during the observability slice.

### ✅ [DONE] web — UI strings extracted to constants/strings.ts (PR #4)

### 🟡 [LOW] web — hardcoded UI text in pages (HISTORICAL)
- Source: `apps/web/src/pages/LoginPage.tsx`, `apps/web/src/pages/MeetingsPage.tsx`
- Strings like "Sign in to meetflow", "No meetings yet" are inline.
- CLAUDE.md `02-code` says "use `constants/` or i18n keys".
- **S2 action**: introduce `apps/web/src/constants/strings.ts` (or i18n setup) before adding a 3rd page.

### ✅ [DONE] web — MeetingSummary already uses shared MeetingResponse (verified 2026-04-08)

### 🟡 [LOW] web — MeetingSummary local interface duplicates shared schema (HISTORICAL)
- Source: `apps/web/src/pages/MeetingsPage.tsx:3-6`
- Local `MeetingSummary` interface mirrors `MeetingResponse` from `@meetflow/shared-types`.
- **S2 action**: when `fetchMeetings()` is wired, remove the local interface and use the shared type directly.

### 🟡 [LOW] infra — local-dev MinIO credentials in compose
- Source: `infra/compose/docker-compose.yml` lines 10, 48
- Literal credentials embedded: `meetflow-local` / `meetflow-local-secret-change-me`.
- Conventional for local-only compose (and the secret literally contains `change-me`), but production compose must source from env.
- **S2 action**: split `docker-compose.yml` into `docker-compose.local.yml` (literals OK) and `docker-compose.prod.yml` (env-only) when production deploy slice begins.

---

## Backlog from earlier work

### ✅ [DONE] G007 — PII regex masking implemented (PR #3, 2026-04-08)
email / KRRN / 신용카드(Luhn) / 전화 4종 마스킹 + jest 16/16 PASS. 인명 NER만 deferred.

### 🟠 [MED] G007 — implement real PII masking in PiiSanitizerService (HISTORICAL)
- Source: `apps/api/src/common/pii-sanitizer/pii-sanitizer.service.ts`, `apps/worker/src/common/pii-sanitizer/pii-sanitizer.service.ts`
- S1 stub returns input unchanged. The architectural barrier is in place; only the masking logic is missing.
- **S2 action**: regex-based masking for email, phone numbers, KR resident-ids, names. Cover both api and worker copies (or extract into shared package).
