/**
 * Shared constants for the transcribe BullMQ queue.
 *
 * The queue name MUST match the worker-side Processor decorator
 * (`apps/worker/src/jobs/transcribe/transcribe.processor.ts`) — otherwise
 * jobs enqueued from the API will never be picked up.
 */
export const TRANSCRIBE_QUEUE = 'transcribe'

export interface TranscribeJobData {
  audioAssetId: string
  storageKey: string
  meetingId: string
  userId: string
  language: string
}
