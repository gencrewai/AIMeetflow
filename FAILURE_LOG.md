# FAILURE_LOG.md — meetflow

> Recurring failure patterns are recorded here.
> Planner checks this file at session start.
> Builder records patterns here after 3 consecutive failures.

## Format

```
## FAIL-{N}
- Symptom: {what error/problem}
- Tried: {what was attempted}
- Cause: {why it failed}
- Fix: {how it was resolved}
- Prevention: {what to check first next time}
```

---

## FAIL-001 — pnpm + .env quoted values break PrismaClient

- **Symptom**: API boot fails with `URL must start with postgresql://` even though
  `.env` looks correct (`DATABASE_URL="postgresql://..."`)
- **Tried**:
  1. Reordering ConfigModule load — no effect
  2. dotenv `override: true` — no effect (ConfigModule reads from `process.env`
     after pnpm has already injected the quoted value)
  3. Comparing `.env` to `.env.example` line-by-line — looked identical
- **Root cause**: pnpm (verified empirically 2026-04-07) injects raw `.env` line
  values into the spawned child process's `process.env` **without** stripping
  surrounding double or single quotes. So a line `DATABASE_URL="postgresql://..."`
  becomes `process.env.DATABASE_URL = '"postgresql://..."'` (literal quotes
  included). PrismaClient captures `process.env.DATABASE_URL` at constructor
  time (not at `$connect` time), so the quoted value never reaches dotenv's
  parsing logic in `@nestjs/config`.
- **Fix**: `apps/api/src/main.ts` walks every key in `process.env` once, at the
  absolute earliest point in bootstrap, and strips matching surrounding double
  or single quotes. Idempotent. Runs **before** `NestFactory.create`.
- **Prevention check**:
  1. `apps/api/src/main.ts` — zod-based `EnvSchema` validates required keys
     immediately after the sanitize loop (fail-fast at boot)
  2. `apps/api/src/prisma/prisma.service.ts` — constructor explicitly throws
     if `databaseUrl.startsWith('"')`, with a directive error message that
     points back to this entry (defense in depth + Lesson 3)
  3. `scripts/smoke-api.mjs` — first step is `GET /health`, which fails fast
     if the API can't even boot
- **Where**:
  - `apps/api/src/main.ts:20-28` (sanitize loop)
  - `apps/api/src/main.ts` (zod env validator block)
  - `apps/api/src/prisma/prisma.service.ts` (quote pre-check)
- **Status**: Resolved (working tree, awaiting commit as part of S2 wrap-up)
- **Casebook**: `docs/guide/AI_AGENT_FAILURE_CASEBOOK.md` Lesson 1, Lesson 3

---

## FAIL-002 — `@UsePipes` method-level conflicts with `@CurrentUser` parameter

- **Symptom**: `POST /meetings` returns `400 Bad Request` with body
  `{"message":"Validation failed","issues":[{"path":"","code":"invalid_type",
  "message":"Expected object, received string"}]}` despite a valid JSON body
  and a valid Bearer token
- **Tried**:
  1. Verified the JWT strategy returns the user — confirmed
  2. Verified `CreateMeetingRequestSchema` shape against the request body —
     correct
  3. Logged the raw `req.body` in the controller — was the expected object
- **Root cause**: `MeetingsController` was built by copying the
  `@UsePipes(new ZodValidationPipe(...))` method-level pattern from
  `AuthController`. `@UsePipes` applies the pipe to **every** parameter of
  the decorated method, not just `@Body()`. `AuthController` works because
  its only non-`@Body()` parameter is `@Res({ passthrough: true })`, which
  NestJS bypasses for pipes. `MeetingsController.create` has
  `@CurrentUser('id') ownerId: string` — a regular param decorator that **is**
  subject to method-level pipes. Zod therefore received the plain string
  user-id at the schema root, rejected it as `Expected object, received string`,
  and threw before `@Body()` was ever parsed.
- **Fix**: Switch `MeetingsController` to **parameter-level** pipes:
  `@Body(new ZodValidationPipe(CreateMeetingRequestSchema)) body: CreateMeetingRequest`.
  `AuthController` is left as-is because its parameter shape (only `@Body()`
  + `@Res()`) is safe for method-level `@UsePipes`.
- **Prevention check**:
  1. `scripts/smoke-api.mjs` covers `POST /meetings` on every run — would
     have caught this on the very first invocation
  2. `CLAUDE.md` 04-workflow "Pattern Copy Verification" block requires
     diffing parameter signatures before declaring a copy done
  3. `.claude/hooks/require-smoke-after-controller-edit.mjs` marks the repo
     as needing smoke whenever a `*.controller.ts` is touched
- **Where**:
  - `apps/api/src/modules/meetings/meetings.controller.ts:31-50` (parameter-level
    pipe + warning comment)
  - Contrast: `apps/api/src/modules/auth/auth.controller.ts:56-66` (method-level
    pipe — kept, safe because no extra param decorators)
- **Status**: Resolved (working tree, awaiting commit as part of S2 wrap-up)
- **Casebook**: `docs/guide/AI_AGENT_FAILURE_CASEBOOK.md` Lesson 1, Lesson 2
