import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module'
import { MeetingsModule } from '../meetings/meetings.module'
import { SharesController, SharedController } from './shares.controller'
import { SharesService } from './shares.service'
import { SharesRepository } from './shares.repository'

/**
 * Shares module — F014 link-based meeting sharing.
 *
 * Imports AuthModule for JwtAuthGuard (used by SharesController).
 * Imports MeetingsModule for MeetingsRepository (ownership checks).
 * SharedController is deliberately NOT guarded — it serves the public
 * GET /shared/:token endpoint.
 */
@Module({
  imports: [AuthModule, MeetingsModule],
  controllers: [SharesController, SharedController],
  providers: [SharesService, SharesRepository],
})
export class SharesModule {}
