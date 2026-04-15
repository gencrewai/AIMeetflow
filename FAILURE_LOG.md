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

---

## FAIL-003 — `git checkout -b <feature> origin/develop` silently sets develop as upstream → feature commits pushed directly to develop

- **Symptom**: On 2026-04-15, two feature commits (`7b7b842 refactor(web): replace hardcoded colors with theme tokens`, `d24076b feat(web): sidebar restructure to match prototype (B-1)`) landed **directly on `origin/develop`** without a PR. `origin/develop` HEAD advanced from `880c09f` to `d24076b`. 01-git critical rule violated (no direct push to protected branches, PR gate bypassed, no human approval).
- **Tried**:
  1. `git log origin/develop..HEAD` showed 0 commits ahead → "feature branch is clean" illusion
  2. `reviewer` agent approved the PR content but is read-only and cannot detect remote-ref divergence
  3. Post-mortem: `gh api repos/.../branches/develop` confirmed develop HEAD = our feature commit SHA
- **Root cause**: The branch was created with
  ```
  git checkout -b feature/260415-sidebar-main-proto-parity origin/develop
  ```
  Git's default behavior for `checkout -b <name> <remote-ref>` is to **set the new branch's upstream to that remote ref** (`branch.<name>.merge = refs/heads/develop`). A subsequent `git push` with no explicit refspec then pushes **HEAD → develop**, not HEAD → feature. The intent was to use `origin/develop` only as the **starting point** (base), not as the **tracking target**.
- **Fix** (one-time, applied 2026-04-15):
  - Decision: keep the commits on develop (option C — force-push recovery is R2 and the code itself was reviewer-APPROVED and destined for develop anyway). Recorded the rule violation in session + memory instead of rewriting history.
  - Re-pointed the feature branch's upstream to itself:
    ```
    git branch --unset-upstream feature/260415-sidebar-main-proto-parity
    git branch --set-upstream-to=origin/feature/260415-sidebar-main-proto-parity
    ```
- **Prevention check** (apply before every `checkout -b` from a remote base):
  1. **Preferred branch creation pattern** — fork from remote ref but without upstream tracking:
     ```
     git fetch origin
     git switch -c feature/<yymmdd>-<desc> --no-track origin/develop
     ```
     `--no-track` blocks the implicit upstream. First push must then be explicit:
     ```
     git push -u origin feature/<yymmdd>-<desc>
     ```
  2. **Alternative** — create from current HEAD after fetching + ff:
     ```
     git fetch origin && git checkout develop && git pull --ff-only
     git checkout -b feature/<yymmdd>-<desc>   # no remote ref → no upstream set
     ```
  3. **Pre-push self-check** (add to agent workflow):
     ```
     git rev-parse --abbrev-ref --symbolic-full-name @{upstream}
     ```
     Must equal `origin/<current-branch-name>`. If it says `origin/develop` or `origin/main`, **abort push immediately** and run the `--unset-upstream` + `--set-upstream-to` fix above before retrying.
  4. Builder agents: when running `git push` with no args, always verify upstream first. Prefer explicit `git push origin <branch>:<branch>` to make the target visible in logs.
- **Where**:
  - N/A (process/tooling rule, not a code location)
  - Memory entry: `C:\Users\choa712\.claude\projects\d--dev-project-meetflow\memory\feedback_branch_upstream_trap.md`
- **Status**: Resolved (rule documented + upstream re-pointed). Preventing recurrence via the `--no-track` convention above.
- **Casebook**: candidate for cross-project lesson — `checkout -b <name> <remote-ref>` upstream trap affects any repo using PR-gated protected branches.
