// LLM-INPUT-BARRIER: this module is the SINGLE entry point for PII scrubbing
// in the worker process. Any code path that hands text to an LLM MUST call
// PiiSanitizerService.sanitize() first. Do not bypass.
//
// G007 (S2): regex masking for emails, Korean RRNs, credit cards (Luhn), and
// phone numbers. Person-name NER deferred. Implementation mirrors the api
// service exactly — keep them in sync until extracted to a shared package.

import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class PiiSanitizerService {
  private readonly logger = new Logger(PiiSanitizerService.name);

  sanitize(text: string): string {
    if (typeof text !== 'string') {
      this.logger.warn('sanitize() called with non-string input — coercing to empty');
      return '';
    }
    let out = text;
    out = maskEmails(out);
    out = maskKoreanRrn(out);
    out = maskCreditCards(out);
    out = maskPhones(out);
    return out;
  }
}

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const KRRN_RE = /\b\d{6}-[1-4]\d{6}\b/g;
const PHONE_RE = /(?:\+?\d{1,3}[-.\s])?\(?\d{2,4}\)?[-.\s]\d{3,4}[-.\s]\d{4}\b/g;
const CC_CANDIDATE_RE = /\b(?:\d[ -]?){12,18}\d\b/g;

export function maskEmails(text: string): string {
  return text.replace(EMAIL_RE, '[EMAIL]');
}

export function maskKoreanRrn(text: string): string {
  return text.replace(KRRN_RE, '[KRRN]');
}

export function maskPhones(text: string): string {
  return text.replace(PHONE_RE, '[PHONE]');
}

export function maskCreditCards(text: string): string {
  return text.replace(CC_CANDIDATE_RE, (match) => {
    const digits = match.replace(/[\s-]/g, '');
    if (digits.length < 13 || digits.length > 19) return match;
    return luhn(digits) ? '[CARD]' : match;
  });
}

export function luhn(digits: string): boolean {
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = digits.charCodeAt(i) - 48;
    if (n < 0 || n > 9) return false;
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}
