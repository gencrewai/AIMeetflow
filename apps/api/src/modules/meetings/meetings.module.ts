import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module'
import { MeetingsController } from './meetings.controller'
import { MeetingsService } from './meetings.service'
import { MeetingsRepository } from './meetings.repository'
import { TranscriptsModule } from '../transcripts/transcripts.module'

/**
 * Imports AuthModule so JwtAuthGuard (and the underlying passport-jwt
 * strategy) is available to MeetingsController via @UseGuards. We do NOT
 * re-provide JwtAuthGuard here — that would double-register the strategy.
 */
@Module({
  imports: [AuthModule, TranscriptsModule],
  controllers: [MeetingsController],
  providers: [MeetingsService, MeetingsRepository],
  exports: [MeetingsService, MeetingsRepository]
})
export class MeetingsModule {}
