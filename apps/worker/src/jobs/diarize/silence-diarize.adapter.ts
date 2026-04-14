/**
 * SilenceDiarizeAdapter — heuristic speaker diarization based on silence gaps.
 *
 * Algorithm:
 *  1. Sort TranscriptSegments by startMs.
 *  2. A gap >= SPEAKER_CHANGE_GAP_MS between consecutive segments signals a
 *     speaker change.
 *  3. Speakers are labelled A, B, C... in order of first appearance.
 *  4. Individual segment boundaries are preserved (no merging of adjacent turns).
 *
 * This adapter is selected when DIARIZE_PROVIDER=whisper-silence.
 * The audioUrl parameter from the DiarizeAdapter contract is intentionally
 * ignored — the adapter works from pre-persisted DB segments identified by
 * meetingId, which is supplied via the context object passed from DiarizeService.
 */

import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { DiarizeAdapter, DiarizeAdapterResult } from './diarize.adapter';

/** Minimum silence gap (ms) between segments to trigger a speaker change. */
const SPEAKER_CHANGE_GAP_MS = 500;

const SPEAKER_LABELS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

@Injectable()
export class SilenceDiarizeAdapter implements DiarizeAdapter {
  private readonly logger = new Logger(SilenceDiarizeAdapter.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * audioUrl is ignored. The adapter resolves segments from the DB using the
   * meetingId stored on the adapter instance via setMeetingId() before each call.
   * DiarizeService is responsible for calling setMeetingId() prior to diarize().
   */
  private currentMeetingId: string | null = null;

  setMeetingId(meetingId: string): void {
    this.currentMeetingId = meetingId;
  }

  async diarize(_audioUrl: string): Promise<DiarizeAdapterResult> {
    const meetingId = this.currentMeetingId;
    if (!meetingId) {
      throw new Error('SilenceDiarizeAdapter: meetingId not set before diarize()');
    }

    this.logger.log(`silence-diarize — meeting=${meetingId}`);

    // Load the current transcript version's segments ordered by time.
    const version = await this.prisma.transcriptVersion.findFirst({
      where: { meetingId, isCurrent: true },
      select: { id: true },
    });

    if (!version) {
      this.logger.warn(`silence-diarize — no current transcript version for meeting=${meetingId}`);
      return { speakers: [] };
    }

    const segments = await this.prisma.transcriptSegment.findMany({
      where: { versionId: version.id },
      orderBy: { startMs: 'asc' },
      select: { id: true, startMs: true, endMs: true },
    });

    if (segments.length === 0) {
      this.logger.warn(`silence-diarize — no segments for version=${version.id}`);
      return { speakers: [] };
    }

    // Assign speaker labels based on silence gaps.
    // speakerSegments[speakerIndex] = array of { start, end } in seconds.
    const speakerSegments: Array<Array<{ start: number; end: number }>> = [];
    const segmentSpeakerIndex: number[] = [];

    let currentSpeakerIdx = 0;
    speakerSegments.push([]);

    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i]!;

      if (i > 0) {
        const prevSeg = segments[i - 1]!;
        const gapMs = seg.startMs - prevSeg.endMs;
        if (gapMs >= SPEAKER_CHANGE_GAP_MS) {
          // Advance to the next speaker slot (cycle if we exceed label list).
          currentSpeakerIdx =
            (currentSpeakerIdx + 1) % Math.max(SPEAKER_LABELS.length, 1);
          if (!speakerSegments[currentSpeakerIdx]) {
            speakerSegments[currentSpeakerIdx] = [];
          }
        }
      }

      speakerSegments[currentSpeakerIdx]!.push({
        start: seg.startMs / 1000,
        end: seg.endMs / 1000,
      });
      segmentSpeakerIndex.push(currentSpeakerIdx);
    }

    // Build the result: one DiarizeAdapterSpeaker per unique speaker index used.
    const usedIndices = [...new Set(segmentSpeakerIndex)].sort((a, b) => a - b);

    const speakers = usedIndices.map((idx) => ({
      id: `speaker-${SPEAKER_LABELS[idx] ?? String(idx)}`,
      segments: speakerSegments[idx] ?? [],
    }));

    this.logger.log(
      `silence-diarize done — meeting=${meetingId} speakers=${speakers.length} segments=${segments.length}`,
    );

    return { speakers };
  }
}
