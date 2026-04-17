/**
 * Payload for the `summarize` BullMQ job.
 *
 * FIXME(S2): mirror against a Zod schema in @meetflow/shared-types.
 */
export interface SummarizeJobData {
  meetingId: string;
  transcriptVersionId: string;
  language?: string;
}

export interface SummarizeJobResult {
  summary: string;
  actionItems: string[];
  decisions?: string[];
}
