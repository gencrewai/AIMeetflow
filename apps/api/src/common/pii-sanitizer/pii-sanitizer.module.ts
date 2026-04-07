import { Global, Module } from '@nestjs/common'
import { PiiSanitizerService } from './pii-sanitizer.service'

/**
 * Global module so any feature module that needs to call an LLM can inject
 * PiiSanitizerService without re-importing this module.
 *
 * 02-code: any module that calls an LLM SDK must depend on this service.
 * Reviewer should reject PRs that import an LLM SDK without it.
 */
@Global()
@Module({
  providers: [PiiSanitizerService],
  exports: [PiiSanitizerService]
})
export class PiiSanitizerModule {}
