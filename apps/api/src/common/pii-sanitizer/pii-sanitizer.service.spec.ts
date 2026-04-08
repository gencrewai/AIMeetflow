import { PiiSanitizerService, luhn } from './pii-sanitizer.service'

describe('PiiSanitizerService', () => {
  const svc = new PiiSanitizerService()

  describe('non-string defense', () => {
    it('coerces non-string to empty', () => {
      // @ts-expect-error — exercising defensive branch
      expect(svc.sanitize(undefined)).toBe('')
      // @ts-expect-error
      expect(svc.sanitize(null)).toBe('')
      // @ts-expect-error
      expect(svc.sanitize(123)).toBe('')
    })
  })

  describe('email', () => {
    it('masks plain email', () => {
      expect(svc.sanitize('contact me at alice@example.com today')).toBe(
        'contact me at [EMAIL] today'
      )
    })
    it('masks multiple emails', () => {
      expect(svc.sanitize('a@b.co and c.d+tag@e.io')).toBe('[EMAIL] and [EMAIL]')
    })
  })

  describe('korean rrn', () => {
    it('masks YYMMDD-NNNNNNN', () => {
      expect(svc.sanitize('주민번호 900101-1234567 확인')).toBe('주민번호 [KRRN] 확인')
    })
    it('does not mask if 7th digit out of 1-4', () => {
      expect(svc.sanitize('900101-9234567')).toBe('900101-9234567')
    })
  })

  describe('phone', () => {
    it('masks Korean mobile', () => {
      expect(svc.sanitize('연락처 010-1234-5678')).toBe('연락처 [PHONE]')
    })
    it('masks +82 international', () => {
      expect(svc.sanitize('call +82 10-1234-5678 now')).toBe('call [PHONE] now')
    })
    it('masks dotted format', () => {
      expect(svc.sanitize('02.123.4567')).toBe('[PHONE]')
    })
    it('does not mask 11-digit pure id without separators', () => {
      expect(svc.sanitize('id=01012345678')).toBe('id=01012345678')
    })
  })

  describe('credit card (Luhn)', () => {
    it('masks valid Visa test number with hyphens', () => {
      // 4111 1111 1111 1111 — well-known Luhn-valid test card
      expect(svc.sanitize('card: 4111-1111-1111-1111 ok')).toBe('card: [CARD] ok')
    })
    it('masks valid Visa test number with spaces', () => {
      expect(svc.sanitize('4111 1111 1111 1111')).toBe('[CARD]')
    })
    it('Luhn-invalid 16-digit string is not tagged [CARD] (phone fallback acceptable)', () => {
      // Sanitization favors over-masking — a Luhn-invalid CC-shaped string
      // may be partially eaten by the phone regex. The contract is "no [CARD]
      // tag without Luhn pass", not "exact passthrough".
      const out = svc.sanitize('1234-5678-9012-3456')
      expect(out).not.toContain('[CARD]')
    })
  })

  describe('luhn helper', () => {
    it('accepts valid', () => {
      expect(luhn('4111111111111111')).toBe(true)
      expect(luhn('5555555555554444')).toBe(true)
    })
    it('rejects invalid', () => {
      expect(luhn('1234567890123456')).toBe(false)
      expect(luhn('4111111111111112')).toBe(false)
    })
    it('rejects non-digits', () => {
      expect(luhn('41111a1111111111')).toBe(false)
    })
  })

  describe('combined', () => {
    it('masks several PII types in one pass', () => {
      const input = 'alice@example.com / 010-1234-5678 / 4111-1111-1111-1111'
      expect(svc.sanitize(input)).toBe('[EMAIL] / [PHONE] / [CARD]')
    })
  })
})
