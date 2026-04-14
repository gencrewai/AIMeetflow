// LLM-INPUT-BARRIER: all LLM inputs must pass through PiiSanitizerService.sanitize()
// Root module for the meetflow worker process.

import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';

import { TranscribeModule } from './jobs/transcribe/transcribe.module';
import { DiarizeModule } from './jobs/diarize/diarize.module';
import { SummarizeModule } from './jobs/summarize/summarize.module';
import { PiiSanitizerModule } from './common/pii-sanitizer/pii-sanitizer.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', 'apps/worker/.env'],
    }),

    // BullMQ Redis connection — read directly from process.env since main.ts
    // loads dotenv before NestFactory, so process.env is already populated.
    BullModule.forRoot({
      connection: {
        url: process.env['REDIS_URL'] ?? 'redis://localhost:6379',
      } as unknown as Record<string, unknown>,
    }),

    // PII sanitizer must be available to any LLM-touching processor.
    // It is the SINGLE entry point for LLM input scrubbing in this process.
    PiiSanitizerModule,

    // Prisma — global so TranscriptRepository and future repositories can inject
    // PrismaService without re-importing PrismaModule.
    PrismaModule,

    // Job processors.
    TranscribeModule,
    DiarizeModule,
    SummarizeModule,
  ],
})
export class AppModule {}
