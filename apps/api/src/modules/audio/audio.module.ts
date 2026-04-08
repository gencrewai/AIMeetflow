import { Module } from '@nestjs/common'
import { AudioController } from './audio.controller'
import { AudioService } from './audio.service'
import { AudioAssetsRepository } from './audio.repository'
import { StorageModule } from '../../common/storage/storage.module'
import { MeetingsModule } from '../meetings/meetings.module'
import { AuthModule } from '../auth/auth.module'

@Module({
  imports: [StorageModule, MeetingsModule, AuthModule],
  controllers: [AudioController],
  providers: [AudioService, AudioAssetsRepository],
  exports: [AudioService]
})
export class AudioModule {}
