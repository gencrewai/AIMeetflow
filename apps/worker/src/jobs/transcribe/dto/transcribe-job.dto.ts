/**
 * Payload for the `transcribe` BullMQ job.
 *
 * FIXME(S2): mirror this against a Zod schema in @meetflow/shared-types
 * once the queue contracts are stabilised.
 */
export interface TranscribeJobData {
  audioAssetId: string;
  storageKey: string;
  meetingId: string;
  userId: string;
  language: string;
}

/**
 * Result returned by TranscribeService.run().
 * Mirrors the SttAdapter contract for now.
 */
export interface TranscribeJobResult {
  segments: Array<{
    start: number;
    end: number;
    text: string;
  }>;
}
