import { Injectable, Logger } from '@nestjs/common'
import { sanitizePii } from '@meetflow/shared-utils'

/**
 * PiiSanitizerService — NestJS wrapper around the shared sanitizePii function.
 *
 * 02-code / 03-security: this is the ONLY injectable that touches text on its
 * way to an LLM SDK. No controller, service, repository, or worker may invoke
 * an LLM SDK without first passing the input through `sanitize()`.
 *
 * The actual regex logic lives in `@meetflow/shared-utils` (single source of truth).
 */
@Injectable()
export class PiiSanitizerService {
  private readonly logger = new Logger(PiiSanitizerService.name)

  sanitize(text: string): string {
    if (typeof text !== 'string') {
      this.logger.warn('PiiSanitizer received non-string input; coercing to empty string')
      return ''
    }

    return sanitizePii(text)
  }
}
