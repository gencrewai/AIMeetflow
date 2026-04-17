/**
 * Pluggable LLM adapter contract for summarisation.
 *
 * IMPORTANT: callers must pre-sanitise text via PiiSanitizerService.sanitize()
 * BEFORE passing it to summarize(). The adapter itself does NOT sanitise —
 * it trusts that PiiSanitizer (the single LLM-input choke point) has run.
 */
export interface LlmSummary {
  shortSummary: string;
  summary: string;
  decisions: string[];
  actionItems: string[];
}

export interface LlmAdapter {
  summarize(text: string, language?: string): Promise<LlmSummary>;
}

/** DI token for the adapter. */
export const LLM_ADAPTER = Symbol('LLM_ADAPTER');
