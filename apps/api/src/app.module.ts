// LLM-INPUT-BARRIER: all LLM inputs must pass through PiiSanitizerService.sanitize()
// Single entry point — no other module/file may invoke an LLM SDK directly.
// See: src/common/pii-sanitizer/pii-sanitizer.service.ts

import { Module } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { BullModule } from '@nestjs/bullmq'
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler'
import { PrismaModule } from './prisma/prisma.module'
import { PiiSanitizerModule } from './common/pii-sanitizer/pii-sanitizer.module'
import { AuditModule } from './common/audit/audit.module'
import { RuntimeFlagsModule } from './common/runtime-flags/runtime-flags.module'
import { HealthModule } from './modules/health/health.module'
import { AuthModule } from './modules/auth/auth.module'
import { MeetingsModule } from './modules/meetings/meetings.module'
import { AudioModule } from './modules/audio/audio.module'
import { RealtimeModule } from './modules/audio/realtime.module'
import { TranscriptsModule } from './modules/transcripts/transcripts.module'
import { UsersModule } from './modules/users/users.module'
import { SharesModule } from './modules/shares/shares.module'
import { SearchModule } from './modules/search/search.module'
import { AdminModule } from './modules/admin/admin.module'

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
    // Rate limiting — RATE_LIMIT_TTL_SECONDS / RATE_LIMIT_MAX env vars.
    // ThrottlerGuard is registered as a global APP_GUARD below so it applies
    // to every route without per-controller decoration.
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        throttlers: [
          {
            ttl: Number(config.get<string>('RATE_LIMIT_TTL_SECONDS') ?? 60) * 1000,
            limit: Number(config.get<string>('RATE_LIMIT_MAX') ?? 100)
          }
        ]
      })
    }),
    // Global BullMQ connection — queues are registered per-module via
    // BullModule.registerQueue({ name }). Connection URL comes from REDIS_URL
    // (validated at boot by EnvSchema in main.ts).
    BullModule.forRootAsync({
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
    AuditModule,
    RuntimeFlagsModule,
    HealthModule,
    AuthModule,
    MeetingsModule,
    AudioModule,
    RealtimeModule,
    TranscriptsModule,
    UsersModule,
    SharesModule,
    SearchModule,
    AdminModule
  ],
  providers: [
    // Apply ThrottlerGuard globally — all routes are rate-limited by default.
    // Individual routes can opt out with @SkipThrottle() if needed.
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard
    }
  ]
})
export class AppModule {}
