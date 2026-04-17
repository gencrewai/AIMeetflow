# @meetflow/worker

NestJS standalone background worker for the meetflow monorepo.

This is **not** an HTTP server — it boots via `NestFactory.createApplicationContext()`
and consumes BullMQ jobs from Redis. There is no `app.listen()` call and no
controllers/routes.

## Queues consumed

| Queue        | Purpose                              | Adapter (S1 stub)         |
| ------------ | ------------------------------------ | ------------------------- |
| `transcribe` | Speech-to-text for an audio asset    | `StubSttAdapter`          |
| `diarize`    | Speaker diarization                  | `StubDiarizeAdapter`      |
| `summarize`  | LLM summary + action items           | `StubLlmAdapter`          |

All three are stubs in S1. Real provider adapters land in S2, selected via
`STT_PROVIDER` / `DIARIZE_PROVIDER` / `LLM_PROVIDER` env vars.

## LLM input barrier

`apps/worker/src/common/pii-sanitizer/pii-sanitizer.service.ts` is the **single
entry point** for PII scrubbing in this process. The summarize processor is the
only code path that hands text to an LLM, and it MUST call
`piiSanitizer.sanitize()` before invoking the LLM adapter. Do not bypass.

The api app has its own duplicate PiiSanitizer module by design (separate
process). Both will eventually share an extracted package.

## Running locally

Requires Redis running locally — bring it up via the root infra compose stack:

```bash
docker compose -f infra/compose/docker-compose.yml up -d redis
```

Then, from the repo root:

```bash
pnpm --filter @meetflow/worker dev   # nest start --watch
pnpm --filter @meetflow/worker build # nest build
pnpm --filter @meetflow/worker start # node dist/main.js
```

## Environment variables

See `apps/worker/.env.example`. Real values are loaded from the root `.env`
via `@nestjs/config` (`isGlobal: true`).

For batch transcription model switching:
- `OPENAI_BATCH_TRANSCRIBE_MODEL=whisper-1` (default)
- can be changed to `gpt-4o-mini-transcribe` / `gpt-4o-transcribe` without code changes

## Graceful shutdown

`main.ts` listens for `SIGTERM` and `SIGINT` and closes the Nest application
context cleanly. Nest shutdown hooks are enabled so providers can release
BullMQ workers and Redis connections.

## Layering

```
Processor (BullMQ entry)  →  Service (business logic)  →  Adapter (external IO)
```

S2 will add a Repository layer for Prisma persistence. Search for
`FIXME(S2):` comments to find the seams.
