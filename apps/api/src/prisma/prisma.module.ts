import { Global, Module } from '@nestjs/common'
import { PrismaService } from './prisma.service'

/**
 * PrismaModule — @Global so repositories in any feature module can inject
 * PrismaService without re-importing this module. This is the ONLY new
 * global module in S2 (PiiSanitizerModule is the other, from S1).
 */
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService]
})
export class PrismaModule {}
