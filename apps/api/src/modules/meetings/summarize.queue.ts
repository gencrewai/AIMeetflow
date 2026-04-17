/**
 * Shared constants for the summarize BullMQ queue.
 *
 * The queue name MUST match the worker-side @Processor decorator in
 * `apps/worker/src/jobs/summarize/summarize.processor.ts`. Mismatch means
 * jobs enqueued from the API will never be picked up.
 *
 * Summarize jobs are triggered manually by the user via
 * POST /meetings/:id/summarize — NOT auto-enqueued after transcribe.
 * This supports the multi-file flow where one Meeting may have several
 * TranscriptVersions transcribed independently before the user requests
 * a single shared summary.
 */
export const SUMMARIZE_QUEUE = 'summarize'

export interface SummarizeJobData {
  meetingId: string
  transcriptVersionId: string
  language?: string
}
