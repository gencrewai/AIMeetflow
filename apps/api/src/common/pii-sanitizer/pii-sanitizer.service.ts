import { Injectable, Logger } from '@nestjs/common'

/**
 * PiiSanitizerService — single entry point for any text destined for an LLM.
 *
 * 02-code / 03-security: this is the ONLY file that touches text on its way
 * to an LLM SDK. No controller, service, repository, or worker may invoke
 * an LLM SDK without first passing the input through `sanitize()`.
 *
 * G007 (S2): regex-based masking for emails, Korean RRNs, credit cards
 * (Luhn-checked), and phone numbers. Person-name NER is deferred.
 *
 * Pipeline order is intentional — most specific patterns run first so a
 * looser regex (e.g. phone) cannot eat a more specific token (e.g. card).
 */
@Injectable()
export class PiiSanitizerService {
  private readonly logger = new Logger(PiiSanitizerService.name)

  /**
   * Sanitize a string before sending to an LLM.
   *
   * Synchronous on purpose — callers cannot accidentally forget to await it.
   */
  sanitize(text: string): string {
    if (typeof text !== 'string') {
      this.logger.warn('PiiSanitizer received non-string input; coercing to empty string')
      return ''
    }
    let out = text
    out = maskEmails(out)
    out = maskKoreanRrn(out)
    out = maskCreditCards(out)
    out = maskPhones(out)
    return out
  }
}

// ---- helpers (module-private, exported for tests) ----

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g
// Korean RRN: YYMMDD-(1-4)NNNNNN. The 7th digit (gender/century) is 1..4.
const KRRN_RE = /\b\d{6}-[1-4]\d{6}\b/g
// Phone: optional +cc, then groups separated by -, ., space, or none.
// Conservative: require at least one separator to reduce false positives on
// pure 11-digit strings (which could be IDs). Matches +82-10-1234-5678,
// 010-1234-5678, (02) 123-4567, etc.
const PHONE_RE = /(?:\+?\d{1,3}[-.\s])?\(?\d{2,4}\)?[-.\s]\d{3,4}[-.\s]\d{4}\b/g
// Credit card candidate: 13–19 digits with optional separators between them.
const CC_CANDIDATE_RE = /\b(?:\d[ -]?){12,18}\d\b/g

export function maskEmails(text: string): string {
  return text.replace(EMAIL_RE, '[EMAIL]')
}

export function maskKoreanRrn(text: string): string {
  return text.replace(KRRN_RE, '[KRRN]')
}

export function maskPhones(text: string): string {
  return text.replace(PHONE_RE, '[PHONE]')
}

export function maskCreditCards(text: string): string {
  return text.replace(CC_CANDIDATE_RE, (match) => {
    const digits = match.replace(/[\s-]/g, '')
    if (digits.length < 13 || digits.length > 19) return match
    return luhn(digits) ? '[CARD]' : match
  })
}

export function luhn(digits: string): boolean {
  let sum = 0
  let alt = false
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = digits.charCodeAt(i) - 48
    if (n < 0 || n > 9) return false
    if (alt) {
      n *= 2
      if (n > 9) n -= 9
    }
    sum += n
    alt = !alt
  }
  return sum % 10 === 0
}
