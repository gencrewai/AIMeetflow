import { Module } from '@nestjs/common'
import { RealtimeGateway } from './realtime.gateway'
import { RuntimeFlagsModule } from '../../common/runtime-flags/runtime-flags.module'

@Module({
  imports: [RuntimeFlagsModule],
  providers: [RealtimeGateway],
})
export class RealtimeModule {}
