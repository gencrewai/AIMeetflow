import { Module } from '@nestjs/common'
import { BullModule } from '@nestjs/bullmq'
import { AudioController } from './audio.controller'
import { AudioService } from './audio.service'
import { AudioAssetsRepository } from './audio.repository'
import { AudioEventsService } from './audio.events.service'
import { TRANSCRIBE_QUEUE } from './audio.queue'
import { StorageModule } from '../../common/storage/storage.module'
import { MeetingsModule } from '../meetings/meetings.module'
import { AuthModule } from '../auth/auth.module'

@Module({
  imports: [
    StorageModule,
    MeetingsModule,
    AuthModule,
    BullModule.registerQueue({ name: TRANSCRIBE_QUEUE })
  ],
  controllers: [AudioController],
  providers: [AudioService, AudioAssetsRepository, AudioEventsService],
  exports: [AudioService]
})
export class AudioModule {}
