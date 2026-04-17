import { Module } from '@nestjs/common'
import { RuntimeFlagsService } from './runtime-flags.service'

@Module({
  providers: [RuntimeFlagsService],
  exports: [RuntimeFlagsService],
})
export class RuntimeFlagsModule {}
