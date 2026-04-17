import { Injectable, Logger } from '@nestjs/common'

/**
 * PiiSanitizerService — single entry point for any text destined for an LLM.
 *
 * 02-code / 03-security: this is the ONLY file that touches text on its way
 * to an LLM SDK. No controller, service, repository, or worker may invoke
 * an LLM SDK without first passing the input through `sanitize()`.
 *
 * S6 (G007): regex-based PII masking implemented for:
 *   - email addresses              (RFC 5321 subset)
 *   - Korean phone numbers         (+82 and 0-prefixed, with optional separators)
 *   - Korean resident registration numbers (RRN — 6-digit hyphen 7-digit)
 */
@Injectable()
export class PiiSanitizerService {
  private readonly logger = new Logger(PiiSanitizerService.name)

  // Email: standard RFC 5321 local-part @ domain TLD pattern
  private static readonly EMAIL_REGEX =
    /[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g

  // Korean phone: +82 or 0 prefix, area code 1-2 digits, subscriber 3-4 digits,
  // last 4 digits, optional separators (hyphen / dot / space)
  private static readonly PHONE_REGEX =
    /(\+82|0)\d{1,2}[\-.\s]?\d{3,4}[\-.\s]?\d{4}/g

  // Korean RRN: 6-digit birth date (optional separator) 7-digit checksum block
  // Conservative match — requires exactly the 6-7 split
  private static readonly RRN_REGEX = /\d{6}[\-\s]?\d{7}/g

  /**
   * Sanitize a string before sending to an LLM.
   * Replaces known PII patterns with opaque placeholders.
   *
   * The signature is synchronous — callers cannot accidentally forget to await.
   */
  sanitize(text: string): string {
    if (typeof text !== 'string') {
      // Defense in depth — never let non-string drift into the LLM payload.
      this.logger.warn('PiiSanitizer received non-string input; coercing to empty string')
      return ''
    }

    return text
      .replace(PiiSanitizerService.EMAIL_REGEX, '[EMAIL]')
      .replace(PiiSanitizerService.RRN_REGEX, '[RRN]')
      .replace(PiiSanitizerService.PHONE_REGEX, '[PHONE]')
  }
}
