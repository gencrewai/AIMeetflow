import { sanitizePii } from './sanitize-pii'

describe('sanitizePii', () => {
  describe('email masking', () => {
    it('should mask simple email', () => {
      expect(sanitizePii('contact user@example.com please')).toBe('contact [EMAIL] please')
    })

    it('should mask multiple emails', () => {
      expect(sanitizePii('from a@b.com to c@d.org')).toBe('from [EMAIL] to [EMAIL]')
    })

    it('should mask email with special chars', () => {
      expect(sanitizePii('user.name+tag@sub.domain.co.kr')).toBe('[EMAIL]')
    })
  })

  describe('phone masking', () => {
    it('should mask Korean mobile (010-xxxx-xxxx)', () => {
      expect(sanitizePii('call 010-1234-5678')).toBe('call [PHONE]')
    })

    it('should mask +82 format', () => {
      expect(sanitizePii('+821012345678')).toBe('[PHONE]')
    })

    it('should mask landline (02-xxx-xxxx)', () => {
      expect(sanitizePii('office 02-123-4567')).toBe('office [PHONE]')
    })
  })

  describe('RRN masking', () => {
    it('should mask RRN that does not overlap with phone pattern', () => {
      expect(sanitizePii('ssn 991215-2345678')).toBe('ssn [RRN]')
    })

    it('should mask RRN without dash', () => {
      expect(sanitizePii('9912152345678')).toBe('[RRN]')
    })

    it('should mask full RRN even when phone pattern could overlap', () => {
      expect(sanitizePii('ssn 901231-1234567')).toBe('ssn [RRN]')
    })
  })

  describe('passthrough', () => {
    it('should not modify text without PII', () => {
      const text = 'This is a normal meeting transcript about Q4 planning.'
      expect(sanitizePii(text)).toBe(text)
    })

    it('should handle empty string', () => {
      expect(sanitizePii('')).toBe('')
    })

    it('should return empty string for non-string input', () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect(sanitizePii(null as any)).toBe('')
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect(sanitizePii(undefined as any)).toBe('')
    })
  })

  describe('combined PII', () => {
    it('should mask email and phone in one string', () => {
      const input = 'Contact john@example.com or 010-9876-5432'
      const result = sanitizePii(input)
      expect(result).toContain('[EMAIL]')
      expect(result).toContain('[PHONE]')
      expect(result).not.toContain('john@example.com')
      expect(result).not.toContain('010-9876-5432')
    })

    it('should mask all PII types including overlapping RRN pattern', () => {
      const input = 'Email: john@example.com, Phone: 010-9876-5432, RRN: 901231-1234567'
      const result = sanitizePii(input)
      expect(result).toContain('[EMAIL]')
      expect(result).toContain('[PHONE]')
      expect(result).toContain('[RRN]')
      expect(result).not.toContain('john@example.com')
      expect(result).not.toContain('010-9876-5432')
      expect(result).not.toContain('901231-1234567')
    })
  })
})
