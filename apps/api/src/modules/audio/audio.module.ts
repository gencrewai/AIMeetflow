import { Module } from '@nestjs/common'
import { AudioController } from './audio.controller'
import { AudioService } from './audio.service'
import { StorageModule } from '../../common/storage/storage.module'

@Module({
  imports: [StorageModule],
  controllers: [AudioController],
  providers: [AudioService],
  exports: [AudioService]
})
export class AudioModule {}
