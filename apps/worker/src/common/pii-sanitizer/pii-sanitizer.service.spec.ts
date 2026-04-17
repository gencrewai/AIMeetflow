import { PiiSanitizerService } from './pii-sanitizer.service'

describe('PiiSanitizerService (Worker wrapper)', () => {
  let service: PiiSanitizerService

  beforeEach(() => {
    service = new PiiSanitizerService()
  })

  it('should delegate to shared sanitizePii and mask email', () => {
    expect(service.sanitize('contact user@example.com please')).toBe('contact [EMAIL] please')
  })

  it('should delegate to shared sanitizePii and mask phone', () => {
    expect(service.sanitize('call 010-1234-5678')).toBe('call [PHONE]')
  })

  it('should delegate to shared sanitizePii and mask RRN', () => {
    expect(service.sanitize('ssn 991215-2345678')).toBe('ssn [RRN]')
  })

  it('should handle non-string input', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(service.sanitize(null as any)).toBe('')
  })

  it('should pass through clean text', () => {
    const text = 'This is a normal meeting transcript about Q4 planning.'
    expect(service.sanitize(text)).toBe(text)
  })
})
