// LLM-INPUT-BARRIER: all LLM inputs must pass through PiiSanitizerService.sanitize()
// Single entry point — no other module/file may invoke an LLM SDK directly.
// See: src/common/pii-sanitizer/pii-sanitizer.service.ts

import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler'
import { APP_GUARD } from '@nestjs/core'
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
    // Global Prisma client — repositories inject PrismaService without re-importing
    PrismaModule,
    // Global rate limiter (S2 / FIXME 🟠) — env-driven TTL & limit.
    // Defaults match .env.example: 60s window, 100 req/window.
    ThrottlerModule.forRoot([
      {
        ttl: Number(process.env.RATE_LIMIT_TTL_SECONDS ?? 60) * 1000,
        limit: Number(process.env.RATE_LIMIT_MAX ?? 100)
      }
    ]),
    // Global LLM input barrier — must be imported before any module that calls an LLM SDK
    PiiSanitizerModule,
    HealthModule,
    AuthModule,
    MeetingsModule,
    AudioModule
  ],
  providers: [
    // Enforce ThrottlerGuard globally so every route is rate-limited by default.
    // Routes can opt out with @SkipThrottle() if needed (e.g. SSE streams).
    { provide: APP_GUARD, useClass: ThrottlerGuard }
  ]
})
export class AppModule {}
