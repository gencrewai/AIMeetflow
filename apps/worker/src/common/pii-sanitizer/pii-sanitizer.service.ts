// LLM-INPUT-BARRIER: this module is the SINGLE entry point for PII scrubbing
// in the worker process. Any code path that hands text to an LLM MUST call
// PiiSanitizerService.sanitize() first. Do not bypass.

import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class PiiSanitizerService {
  private readonly logger = new Logger(PiiSanitizerService.name);

  /**
   * Strip personally identifiable information from arbitrary text before it
   * is shipped to an LLM provider.
   *
   * S1 stub: returns the input unchanged. The contract (single LLM-input
   * choke point) is what matters for S1; the masking implementation lands
   * with the real LLM provider integration.
   *
   * FIXME(G007/S2): implement regex masking for emails / phone numbers / names
   * (and unicode-aware variants), plus a deny-list of project-specific tokens.
   */
  sanitize(text: string): string {
    if (typeof text !== 'string') {
      // Defensive: never let a non-string slip through to the LLM.
      this.logger.warn('sanitize() called with non-string input — coercing to empty');
      return '';
    }
    // S1: passthrough. Future versions return a masked copy.
    return text;
  }
}
