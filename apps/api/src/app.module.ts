// LLM-INPUT-BARRIER: all LLM inputs must pass through PiiSanitizerService.sanitize()
// Single entry point — no other module/file may invoke an LLM SDK directly.
// See: src/common/pii-sanitizer/pii-sanitizer.service.ts

import { Module } from '@nestjs/common'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { BullModule } from '@nestjs/bullmq'
import { PrismaModule } from './prisma/prisma.module'
import { PiiSanitizerModule } from './common/pii-sanitizer/pii-sanitizer.module'
import { HealthModule } from './modules/health/health.module'
import { AuthModule } from './modules/auth/auth.module'
import { MeetingsModule } from './modules/meetings/meetings.module'
import { AudioModule } from './modules/audio/audio.module'

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // .env is loaded explicitly in main.ts BEFORE NestFactory runs, so
      // ConfigModule reads from process.env only. We disable file loading
      // here to make the precedence unambiguous.
      //
      // Why: pnpm injects raw .env line values (including surrounding quotes)
      // into process.env before our process even starts. ConfigModule's
      // default dotenv behavior is `override: false`, so it refuses to fix
      // the quoted value. main.ts now sanitizes process.env directly.
      //
      // FIXME(S3): add validation schema (zod or joi) for required env vars
      ignoreEnvFile: true,
      cache: true
    }),
    // Global BullMQ connection — queues are registered per-module via
    // BullModule.registerQueue({ name }). Connection URL comes from REDIS_URL
    // (validated at boot by EnvSchema in main.ts).
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: {
          url: config.get<string>('REDIS_URL') ?? 'redis://localhost:6379'
        } as unknown as Record<string, unknown>
      })
    }),
    // Global Prisma client — repositories inject PrismaService without re-importing
    PrismaModule,
    // Global LLM input barrier — must be imported before any module that calls an LLM SDK
    PiiSanitizerModule,
    HealthModule,
    AuthModule,
    MeetingsModule,
    AudioModule
  ]
})
export class AppModule {}
