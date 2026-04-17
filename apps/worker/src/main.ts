// LLM-INPUT-BARRIER: all LLM inputs must pass through PiiSanitizerService.sanitize()
// Worker bootstrap — NestJS standalone application context (no HTTP server).

import 'reflect-metadata';
// Load apps/worker/.env into process.env (pnpm does not auto-load .env, 2026-04-15).
import 'dotenv/config';

// ─────────────────────────────────────────────────────────────────────────────
// Sanitize process.env BEFORE NestFactory / ConfigModule / PrismaClient run.
//
// pnpm injects raw .env line values into the spawned child process's
// environment WITHOUT stripping surrounding quotes. So an .env line
// `DATABASE_URL="postgresql://..."` becomes `"postgresql://..."` (literal
// quotes included). PrismaClient then rejects it. dotenv's default
// `override: false` prevents it from fixing values already set.
//
// Fix: strip matching surrounding quotes from every key — idempotent.
// (Same pattern as apps/api/src/main.ts)
// ─────────────────────────────────────────────────────────────────────────────
for (const key of Object.keys(process.env)) {
  const v = process.env[key]
  if (typeof v !== 'string' || v.length < 2) continue
  const first = v.charAt(0)
  const last = v.charAt(v.length - 1)
  if ((first === '"' && last === '"') || (first === "'" && last === "'")) {
    process.env[key] = v.slice(1, -1)
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Fail-fast env validation. Runs after the sanitize loop above and BEFORE
// NestFactory.createApplicationContext — so a misconfigured env produces a
// clear, directive error message instead of an opaque PrismaClient failure.
// ─────────────────────────────────────────────────────────────────────────────
import { z } from 'zod'

const EnvSchema = z
  .object({
    DATABASE_URL: z
      .string()
      .regex(
        /^postgres(ql)?:\/\//,
        'must start with postgresql:// or postgres://'
      ),
    REDIS_URL: z.string().regex(/^redis:\/\//, 'must start with redis://'),
    STT_PROVIDER: z.string().optional(),
    DIARIZE_PROVIDER: z.string().optional(),
    LLM_PROVIDER: z.string().optional(),
    NODE_ENV: z.enum(['development', 'test', 'production']).optional(),
  })
  .passthrough()

const envParse = EnvSchema.safeParse(process.env)
if (!envParse.success) {
  // eslint-disable-next-line no-console
  console.error('[worker-boot] env validation failed:')
  for (const issue of envParse.error.issues) {
    // eslint-disable-next-line no-console
    console.error(`  - ${issue.path.join('.')}: ${issue.message}`)
  }
  process.exit(1)
}

import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { INestApplicationContext } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const logger = new Logger('WorkerBootstrap');

  // Standalone application context — no HTTP listener.
  // Worker only consumes BullMQ jobs.
  const app: INestApplicationContext = await NestFactory.createApplicationContext(AppModule, {
    logger: ['log', 'warn', 'error', 'debug', 'verbose'],
  });

  // Enable Nest shutdown hooks so providers can clean up on SIGTERM/SIGINT.
  app.enableShutdownHooks();

  const shutdown = async (signal: string): Promise<void> => {
    logger.log(`Received ${signal} — closing worker context...`);
    try {
      await app.close();
      logger.log('Worker context closed cleanly.');
      process.exit(0);
    } catch (err) {
      logger.error('Error while closing worker context', err as Error);
      process.exit(1);
    }
  };

  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });

  logger.log('meetflow worker started — consuming queues: transcribe, diarize, summarize');
}

bootstrap().catch((err: unknown) => {
  const logger = new Logger('WorkerBootstrap');
  logger.error('Worker bootstrap failed', err as Error);
  process.exit(1);
});
