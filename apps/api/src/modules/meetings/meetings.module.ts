import { Module } from '@nestjs/common'
import { BullModule } from '@nestjs/bullmq'
import { AuthModule } from '../auth/auth.module'
import { MeetingsController } from './meetings.controller'
import { MeetingsService } from './meetings.service'
import { MeetingsRepository } from './meetings.repository'
import { TranscriptsModule } from '../transcripts/transcripts.module'
import { SUMMARIZE_QUEUE } from './summarize.queue'

/**
 * Imports AuthModule so JwtAuthGuard (and the underlying passport-jwt
 * strategy) is available to MeetingsController via @UseGuards. We do NOT
 * re-provide JwtAuthGuard here — that would double-register the strategy.
 *
 * Registers the summarize BullMQ queue here (rather than in audio.module)
 * because summarize is triggered manually by POST /meetings/:id/summarize,
 * not by the upstream transcribe pipeline.
 */
@Module({
  imports: [
    AuthModule,
    TranscriptsModule,
    BullModule.registerQueue({ name: SUMMARIZE_QUEUE })
  ],
  controllers: [MeetingsController],
  providers: [MeetingsService, MeetingsRepository],
  exports: [MeetingsService, MeetingsRepository]
})
export class MeetingsModule {}
