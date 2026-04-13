import { Global, Module } from '@nestjs/common'
import { AuditService } from './audit.service'

/**
 * AuditModule — @Global so any service can inject AuditService
 * without importing this module explicitly.
 */
@Global()
@Module({
  providers: [AuditService],
  exports: [AuditService],
})
export class AuditModule {}
