// LLM-INPUT-BARRIER: all LLM inputs must pass through PiiSanitizerService.sanitize()
// Root module for the meetflow worker process.

import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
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
    }),

    // BullMQ Redis connection — resolved from REDIS_URL.
    // Wired async so ConfigService is available before connection.
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const redisUrl = config.get<string>('REDIS_URL') ?? 'redis://localhost:6379';
        return {
          // BullMQ accepts a connection URL via the `connection` field as
          // either an ioredis instance or connection options. We pass the
          // url through ioredis-compatible options.
          connection: {
            // ioredis parses url-style options when provided as a single
            // string, but @nestjs/bullmq expects an options object — keep
            // both fields for compatibility across versions.
            url: redisUrl,
          } as unknown as Record<string, unknown>,
        };
      },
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
