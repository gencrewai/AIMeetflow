# AI Agent Failure Casebook — meetflow

> Generalizable lessons extracted from concrete failures.
> Project-specific failure rows live in `FAILURE_LOG.md`.
> This file is **reusable across projects** — when you copy meetflow's
> ai-rules setup elsewhere, copy this file too.
>
> Reading order at session start: planner reads `FAILURE_LOG.md` first
> (project-specific), then this file (cross-project lessons).

---

## Lesson 1 — `tsc` passing ≠ boot passing ≠ happy-path passing

### Origin

`FAIL-001` (env quoting) and `FAIL-002` (`@UsePipes` scope), 2026-04-07.
Both bugs slipped past the agent because "code written + `tsc --noEmit` clean"
was treated as completion. Neither bug fires until the process actually boots
and serves a real request.

### Rule

A code change is **not done** until at least one happy-path call against the
affected route returns the expected status.

### When this triggers (mandatory smoke)

- New `*.controller.ts` file created
- New `*.service.ts` or `*.repository.ts` for an existing controller
- New NestJS module added to `AppModule.imports`
- New Prisma migration applied
- New required `.env` key introduced
- Pattern-copy from another module (see Lesson 2 — also requires smoke)

### Self-check questions before declaring done

1. Has this code actually run? (`tsc` passing is not running.)
2. Has at least one happy-path request hit it and returned the expected status?
3. If a new env key was added, does boot fail-fast when it's missing?
4. If the route requires auth, has smoke covered the authenticated path
   (not just the 401 path)?

### Verification tool

`scripts/smoke-api.mjs` (run via `pnpm smoke`). The script must return exit 0.
If smoke isn't installed in the project, write the minimum sequence by hand:
`/health → signup → login → the new route → cleanup`.

### Anti-pattern

> "I added the controller, types check, lint passes, marking step done."

This is the exact sentence that produced FAIL-001 and FAIL-002. If you find
yourself typing it, stop and run smoke first.

---

## Lesson 2 — Pattern copy without parameter signature diff

### Origin

`FAIL-002`, 2026-04-07. `MeetingsController` was built by copying
`AuthController`'s `@UsePipes(new ZodValidationPipe(...))` method-level pattern.
The copy looked identical at the code level, but the parameter list had
diverged: `MeetingsController.create` has `@CurrentUser('id') ownerId` —
a new parameter decorator that AuthController didn't have. `@UsePipes` applies
the pipe to **every** parameter, so Zod received a plain string user-id at
the schema root and rejected it before `@Body()` was reached.

### Rule

When you copy a controller / service / repository pattern from another
module, the **parameter list** (not just the method body) is part of the
contract you must verify.

### Mandatory verification procedure

1. List the source file's method signatures, **one parameter per line**, with
   each parameter's full decorator chain
2. List the target file's method signatures the same way
3. Diff the two lists
4. For every added or removed parameter decorator, ask: "How does this
   interact with method-level and class-level decorators on this method?"
5. If any class-level or method-level `@UseGuards` / `@UsePipes` /
   `@UseInterceptors` is present, trace the execution order with the new
   parameter set
6. Run `pnpm smoke` against the target route before declaring done

### The trap

Method-level decorators (`@UsePipes`, `@UseGuards`, `@UseInterceptors`) apply
to **all** parameters of the decorated method, not just `@Body()`. NestJS's
`@Res()` and `@Req()` parameters happen to be exempt from `Pipe` execution
(NestJS bypasses pipes for them), so a method that *only* has `@Body() + @Res()`
will work fine with method-level `@UsePipes`. The moment you add a new
parameter decorator like `@CurrentUser`, `@Param`, or `@Query` to a copied
method, the method-level pipe will run against that parameter too — and
typically reject it.

### Safer default

Prefer **parameter-level** pipes:

```ts
async create(
  @CurrentUser('id') ownerId: string,
  @Body(new ZodValidationPipe(CreateRequestSchema)) body: CreateRequest
) { ... }
```

Method-level `@UsePipes` should be reserved for methods whose only validated
parameter is `@Body()` and whose other parameters are exempt (`@Res`/`@Req`).

### Self-check questions

1. Did I literally diff the parameter lists, or did I just glance at them?
2. Is there a class-level or method-level `@UsePipes` / `@UseGuards`?
3. If yes, what's the *full* set of parameters that will pass through it?
4. Did I run smoke against the new route?

---

## Lesson 3 — When library errors don't point at root cause, augment them in code

### Origin

`FAIL-001`, 2026-04-07. PrismaClient's error message was:

> `URL must start with postgresql://`

The actual root cause was that pnpm injected the raw `.env` line value
including surrounding double quotes, so `process.env.DATABASE_URL` literally
began with `"`. The error message technically said this — `"postgres...`
indeed doesn't start with `postgres` — but a human reader sees a value that
"looks correct" and spends 20 minutes hunting for the wrong thing.

### Rule

If you've debugged a library error **once**, the next person (or the next
agent session) shouldn't have to debug it again. Add an explicit pre-check
**in your own code** that throws a more directive error message.

### Pattern

```ts
// Before — relying on the library to fail downstream
const databaseUrl = config.get<string>('DATABASE_URL')
super({ datasources: { db: { url: databaseUrl } } })
// → Error 5 stack frames deep: "URL must start with postgresql://"
//   (gives no hint about pnpm quote bug)

// After — explicit pre-check with a directive message
const databaseUrl = config.get<string>('DATABASE_URL')
if (databaseUrl.startsWith('"') || databaseUrl.startsWith("'")) {
  throw new Error(
    'DATABASE_URL has surrounding quotes — pnpm quoted-value bug detected. ' +
    'See FAILURE_LOG.md FAIL-001.'
  )
}
super({ datasources: { db: { url: databaseUrl } } })
```

The new error message:

1. Names the **root cause** ("pnpm quoted-value bug")
2. Names where to look in the codebase ("`main.ts` env sanitize loop")
3. Names where to read context ("`FAILURE_LOG.md` FAIL-001")

### When this triggers

- After resolving any library error that took more than ~5 minutes to
  understand
- Especially when the library error message describes a *symptom* rather
  than a *cause*
- Especially around env vars, config loading, and DB connections, because
  these surface very early in boot and have high blast radius

### Self-check questions

1. Could this same error fool me again next month?
2. Could a different agent session, with no memory of this debugging,
   solve it from the error message alone?
3. If no to either, add the pre-check.

### Trade-off

This adds defensive code that's only useful when something is broken.
That's fine — boot-path defensive code is one of the few places where
"only triggers in failure" code earns its keep, because failure cost is
high and the check cost is one comparison.

---

## How to add a new Lesson

When adding a Lesson:

1. The Lesson must come from a **concrete failure** (with a `FAIL-NNN` row
   in `FAILURE_LOG.md`). No speculative lessons.
2. The Lesson must be **generalizable** beyond the specific bug — if it
   only applies to one file in one project, it belongs in `FAILURE_LOG.md`,
   not here.
3. Follow the section format above:
   - **Origin**: which `FAIL-NNN` it comes from + 2-3 line summary
   - **Rule**: one sentence
   - **When this triggers / Mandatory procedure / Pattern**
   - **Self-check questions**: 2-4 questions the next agent can ask itself
   - **Verification tool / Anti-pattern / Trade-off** (as applicable)
4. Cross-link from `CLAUDE.md` 04-workflow Definition of Done if the
   Lesson should gate work completion.
