import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module'
import { MeetingsModule } from '../meetings/meetings.module'
import { TranscriptsModule } from '../transcripts/transcripts.module'
import { SharesController, SharesManageController, SharedController } from './shares.controller'
import { SharesService } from './shares.service'
import { SharesRepository } from './shares.repository'

@Module({
  imports: [AuthModule, MeetingsModule, TranscriptsModule],
  controllers: [SharesController, SharesManageController, SharedController],
  providers: [SharesService, SharesRepository],
})
export class SharesModule {}
