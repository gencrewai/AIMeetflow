import { Inject, Injectable, Logger } from '@nestjs/common';
import { DIARIZE_ADAPTER, type DiarizeAdapter } from './diarize.adapter';
import type { DiarizeJobData, DiarizeJobResult } from './dto/diarize-job.dto';
import { PrismaService } from '../../prisma/prisma.service';
import type { SilenceDiarizeAdapter } from './silence-diarize.adapter';

@Injectable()
export class DiarizeService {
  private readonly logger = new Logger(DiarizeService.name);

  constructor(
    @Inject(DIARIZE_ADAPTER) private readonly diarizer: DiarizeAdapter,
    private readonly prisma: PrismaService,
  ) {}

  async run(data: DiarizeJobData): Promise<DiarizeJobResult> {
    this.logger.log(`diarize.run meeting=${data.meetingId} asset=${data.audioAssetId}`);

    // Resolve audioAssetId → storageKey via AudioAsset record.
    const audioAsset = await this.prisma.audioAsset.findUnique({
      where: { id: data.audioAssetId },
      select: { storageKey: true },
    });
    if (!audioAsset) {
      throw new Error(`AudioAsset not found: ${data.audioAssetId}`);
    }
    const audioUrl = `asset://${audioAsset.storageKey}`;

    // SilenceDiarizeAdapter needs meetingId to load segments from DB.
    // Use duck-typing to avoid a hard circular import.
    const adapter = this.diarizer as Partial<SilenceDiarizeAdapter>;
    if (typeof adapter.setMeetingId === 'function') {
      adapter.setMeetingId(data.meetingId);
    }

    const result = await this.diarizer.diarize(audioUrl);

    // Persist diarization result to DB.
    //
    // Strategy:
    //  1. Delete existing auto-generated speakers for this meeting (idempotent re-run).
    //  2. Create Speaker records (one per detected speaker label).
    //  3. Match each TranscriptSegment to a speaker by time overlap, then update
    //     speakerId in batch.
    await this.prisma.$transaction(async (tx) => {
      // 1. Remove previously auto-generated speakers so re-runs are idempotent.
      await tx.speaker.deleteMany({
        where: { meetingId: data.meetingId, status: 'auto' },
      });

      // 2. Create new Speaker records.
      const speakerMap = new Map<string, string>(); // adapterId → DB id

      for (const sp of result.speakers) {
        // label: "화자 A", "화자 B", ...
        // sp.id is "speaker-A", "speaker-B" from silence adapter
        const labelLetter = sp.id.replace('speaker-', '');
        const label = `화자 ${labelLetter}`;

        const created = await tx.speaker.create({
          data: {
            meetingId: data.meetingId,
            label,
            status: 'auto',
          },
          select: { id: true },
        });
        speakerMap.set(sp.id, created.id);
      }

      // 3. Find the current transcript version for this meeting.
      const version = await tx.transcriptVersion.findFirst({
        where: { meetingId: data.meetingId, isCurrent: true },
        select: { id: true },
      });

      if (!version) {
        this.logger.warn(
          `diarize persist — no current transcript version for meeting=${data.meetingId}`,
        );
        return;
      }

      // 4. Load all segments for the current version.
      const segments = await tx.transcriptSegment.findMany({
        where: { versionId: version.id },
        select: { id: true, startMs: true, endMs: true },
      });

      // Build a flat timeline from all diarized speakers: [{ startMs, endMs, dbSpeakerId }].
      type SpeakerInterval = { startMs: number; endMs: number; dbSpeakerId: string };
      const timeline: SpeakerInterval[] = [];
      for (const sp of result.speakers) {
        const dbId = speakerMap.get(sp.id);
        if (!dbId) continue;
        for (const seg of sp.segments) {
          timeline.push({
            startMs: Math.round(seg.start * 1000),
            endMs: Math.round(seg.end * 1000),
            dbSpeakerId: dbId,
          });
        }
      }
      timeline.sort((a, b) => a.startMs - b.startMs);

      // 5. For each transcript segment, find the speaker with maximum overlap.
      for (const segment of segments) {
        let bestSpeakerId: string | null = null;
        let bestOverlap = 0;

        for (const interval of timeline) {
          if (interval.endMs <= segment.startMs) continue;
          if (interval.startMs >= segment.endMs) break; // sorted, no more candidates

          const overlapStart = Math.max(interval.startMs, segment.startMs);
          const overlapEnd = Math.min(interval.endMs, segment.endMs);
          const overlap = overlapEnd - overlapStart;

          if (overlap > bestOverlap) {
            bestOverlap = overlap;
            bestSpeakerId = interval.dbSpeakerId;
          }
        }

        if (bestSpeakerId) {
          await tx.transcriptSegment.update({
            where: { id: segment.id },
            data: { speakerId: bestSpeakerId },
          });
        }
      }

      this.logger.log(
        `diarize persisted meeting=${data.meetingId} speakers=${speakerMap.size} segments=${segments.length}`,
      );
    });

    return {
      speakers: result.speakers,
    };
  }
}
