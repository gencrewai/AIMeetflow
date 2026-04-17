/**
 * sanitizePii — framework-agnostic PII scrubber.
 *
 * This is the SINGLE source-of-truth implementation for PII masking.
 * Both `@meetflow/api` and `@meetflow/worker` delegate to this function
 * via thin NestJS wrappers (PiiSanitizerService).
 *
 * S6 (G007): regex-based PII masking for:
 *   - email addresses              (RFC 5321 subset)
 *   - Korean phone numbers         (+82 and 0-prefixed, with optional separators)
 *   - Korean resident registration numbers (RRN — 6-digit hyphen 7-digit)
 *
 * Ordering: EMAIL → RRN → PHONE (RRN before PHONE to prevent overlap).
 */

// Email: standard RFC 5321 local-part @ domain TLD pattern
const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g

// Korean phone: +82 or 0 prefix, area code 1-2 digits, subscriber 3-4 digits,
// last 4 digits, optional separators (hyphen / dot / space)
const PHONE_REGEX = /(\+82|0)\d{1,2}[-.\s]?\d{3,4}[-.\s]?\d{4}/g

// Korean RRN: 6-digit birth date (optional separator) 7-digit checksum block
// Conservative match — requires exactly the 6-7 split
const RRN_REGEX = /\d{6}[-\s]?\d{7}/g

/**
 * Replace known PII patterns with opaque placeholders.
 *
 * Pure function — no side effects, no framework dependency.
 * Returns empty string for non-string input (defense in depth).
 */
export function sanitizePii(text: string): string {
  if (typeof text !== 'string') {
    return ''
  }

  return text
    .replace(EMAIL_REGEX, '[EMAIL]')
    .replace(RRN_REGEX, '[RRN]')
    .replace(PHONE_REGEX, '[PHONE]')
}
