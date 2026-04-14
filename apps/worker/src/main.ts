// LLM-INPUT-BARRIER: all LLM inputs must pass through PiiSanitizerService.sanitize()
// Worker bootstrap — NestJS standalone application context (no HTTP server).

import 'reflect-metadata';
// Load apps/worker/.env into process.env (pnpm does not auto-load .env, 2026-04-15).
import 'dotenv/config';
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
