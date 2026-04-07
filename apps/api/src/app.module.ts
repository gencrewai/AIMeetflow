// LLM-INPUT-BARRIER: all LLM inputs must pass through PiiSanitizerService.sanitize()
// Single entry point — no other module/file may invoke an LLM SDK directly.
// See: src/common/pii-sanitizer/pii-sanitizer.service.ts

import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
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
      // Read from process.env populated by docker-compose / .env at repo root.
      // FIXME(S3): add validation schema (zod or joi) for required env vars
      cache: true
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
