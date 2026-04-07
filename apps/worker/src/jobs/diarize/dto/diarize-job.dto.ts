/**
 * Payload for the `diarize` BullMQ job.
 *
 * FIXME(S2): mirror against a Zod schema in @meetflow/shared-types.
 */
export interface DiarizeJobData {
  audioAssetId: string;
  meetingId: string;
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
