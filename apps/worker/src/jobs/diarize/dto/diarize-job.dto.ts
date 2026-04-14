/**
 * Payload for the `diarize` BullMQ job.
 *
 * transcriptVersionId is added in S6 so the diarize worker can correlate
 * speaker segments against the persisted transcript version.
 *
 * FIXME(S2): mirror against a Zod schema in @meetflow/shared-types.
 */
export interface DiarizeJobData {
  audioAssetId: string;
  meetingId: string;
  transcriptVersionId?: string;
}

export interface DiarizeSegment {
  start: number;
  end: number;
}

export interface DiarizeSpeaker {
  id: string;
  segments: DiarizeSegment[];
}

export interface DiarizeJobResult {
  speakers: DiarizeSpeaker[];
}
