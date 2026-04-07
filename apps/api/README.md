# @meetflow/api

NestJS 10 backend for **meetflow** — AI meeting recording / transcription / diarization / summary SaaS.

> Part of the meetflow monorepo. See the repo root README for the cross-app overview.

## Stack

- NestJS 10 + Express adapter
- TypeScript 5 (CommonJS output, decorators enabled)
- Prisma 5 (PostgreSQL)
- BullMQ via `@nestjs/bullmq` + Redis 7
- Zod schemas from `@meetflow/shared-types` (validated via per-route `ZodValidationPipe`)

## Layout

```
src/
  main.ts                       Bootstrap (helmet, cookie-parser, CORS, validation)
  app.module.ts                 Root module — imports global PiiSanitizerModule
  modules/
    health/                     GET /health (public)
    auth/                       /auth/{signup,login,logout,refresh}
    meetings/                   /meetings (CRUD)
    audio/                      /audio/upload-url, /audio/:id/transcribe, /audio/:id/sse
  common/
    storage/                    StorageProvider interface + Minio/S3 implementations
    pii-sanitizer/              Single LLM input barrier (PiiSanitizerService)
```

Architecture is strictly **Controller -> Service -> Repository**. Controllers never touch Prisma.

## Run locally

```bash
# from repo root (after pnpm install)
pnpm --filter @meetflow/api dev
```

The dev server listens on `http://localhost:4030` by default. Override with `PORT`.
The web app at `http://localhost:3030` is whitelisted in CORS with credentials enabled
so the refresh-token cookie can flow.

## Type check

```bash
pnpm --filter @meetflow/api typecheck
```

## Wave 1 (S1) status

This skeleton is **stub-only**:

- No Prisma schema yet (S2)
- All controller endpoints wire to stub services that return shaped responses
- All endpoints (except `/health` and `/auth/*`) are tagged `// FIXME(S2): add AuthGuard`
- All `StorageProvider` methods throw `FIXME(S2)` errors
- `PiiSanitizerService.sanitize()` is a pass-through with `FIXME(G007/S2)`

The skeleton compiles (modulo missing `node_modules`) and exposes the
HTTP surface area the web app and worker need to begin integrating against.

## Security barrier

`src/common/pii-sanitizer/pii-sanitizer.service.ts` is the **only** file
that should ever touch text on its way to an LLM SDK. Any new module that
calls an LLM SDK without going through `PiiSanitizerService.sanitize()`
must be rejected by code review.
