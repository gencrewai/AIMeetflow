// LLM-INPUT-BARRIER: this module is the SINGLE entry point for PII scrubbing
// in the worker process. Any code path that hands text to an LLM MUST call
// PiiSanitizerService.sanitize() first. Do not bypass.

import { Injectable, Logger } from '@nestjs/common';

/**
 * PiiSanitizerService — single entry point for any text destined for an LLM.
 *
 * S6 (G007): regex-based PII masking implemented for:
 *   - email addresses              (RFC 5321 subset)
 *   - Korean phone numbers         (+82 and 0-prefixed, with optional separators)
 *   - Korean resident registration numbers (RRN — 6-digit hyphen 7-digit)
 *
 * Keep in sync with apps/api/src/common/pii-sanitizer/pii-sanitizer.service.ts
 */
@Injectable()
export class PiiSanitizerService {
  private readonly logger = new Logger(PiiSanitizerService.name);

  // Email: standard RFC 5321 local-part @ domain TLD pattern
  private static readonly EMAIL_REGEX =
    /[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g;

  // Korean phone: +82 or 0 prefix, area code 1-2 digits, subscriber 3-4 digits,
  // last 4 digits, optional separators (hyphen / dot / space)
  private static readonly PHONE_REGEX =
    /(\+82|0)\d{1,2}[\-.\s]?\d{3,4}[\-.\s]?\d{4}/g;

  // Korean RRN: 6-digit birth date (optional separator) 7-digit checksum block
  private static readonly RRN_REGEX = /\d{6}[\-\s]?\d{7}/g;

  /**
   * Sanitize a string before sending to an LLM.
   * Replaces known PII patterns with opaque placeholders.
   *
   * Synchronous — callers cannot accidentally forget to await.
   */
  sanitize(text: string): string {
    if (typeof text !== 'string') {
      // Defensive: never let a non-string slip through to the LLM.
      this.logger.warn('sanitize() called with non-string input — coercing to empty');
      return '';
    }

    return text
      .replace(PiiSanitizerService.EMAIL_REGEX, '[EMAIL]')
      .replace(PiiSanitizerService.RRN_REGEX, '[RRN]');
      .replace(PiiSanitizerService.PHONE_REGEX, '[PHONE]');
  }
}
