import { Injectable, Logger } from '@nestjs/common'

/**
 * PiiSanitizerService — single entry point for any text destined for an LLM.
 *
 * 02-code / 03-security: this is the ONLY file that touches text on its way
 * to an LLM SDK. No controller, service, repository, or worker may invoke
 * an LLM SDK without first passing the input through `sanitize()`.
 *
 * S1: pass-through stub. The interface is locked in so callers can be wired
 * up immediately without waiting on the regex/NER implementation.
 *
 * Threat model coverage (planned for S2):
 *   - email addresses              (regex)
 *   - international phone numbers  (regex)
 *   - Korean RRN-like patterns     (regex, conservative)
 *   - credit card numbers (Luhn)   (regex + Luhn check)
 *   - person names                 (NER, optional second pass)
 */
@Injectable()
export class PiiSanitizerService {
  private readonly logger = new Logger(PiiSanitizerService.name)

  /**
   * Sanitize a string before sending to an LLM. Currently a pass-through.
   *
   * FIXME(G007/S2): implement regex masking for emails, phone numbers, names.
   * The signature is intentionally synchronous so callers cannot accidentally
   * forget to await it.
   */
  sanitize(text: string): string {
    if (typeof text !== 'string') {
      // Defense in depth — never let non-string drift into the LLM payload.
      this.logger.warn('PiiSanitizer received non-string input; coercing to empty string')
      return ''
    }
    // FIXME(G007/S2): real masking goes here
    return text
  }
}
