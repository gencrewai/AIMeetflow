// LLM-INPUT-BARRIER: this module is the SINGLE entry point for PII scrubbing
// in the worker process. Any code path that hands text to an LLM MUST call
// PiiSanitizerService.sanitize() first. Do not bypass.

import { Injectable, Logger } from '@nestjs/common'
import { sanitizePii } from '@meetflow/shared-utils'

/**
 * PiiSanitizerService — NestJS wrapper around the shared sanitizePii function.
 *
 * The actual regex logic lives in `@meetflow/shared-utils` (single source of truth).
 */
@Injectable()
export class PiiSanitizerService {
  private readonly logger = new Logger(PiiSanitizerService.name)

  sanitize(text: string): string {
    if (typeof text !== 'string') {
      this.logger.warn('sanitize() called with non-string input — coercing to empty')
      return ''
    }

    return sanitizePii(text)
  }
}
