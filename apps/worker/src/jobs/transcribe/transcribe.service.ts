import { Inject, Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import type { Job } from 'bullmq';
import { STT_ADAPTER, type SttAdapter } from './stt.adapter';
import type { TranscribeJobData, TranscribeJobResult } from './dto/transcribe-job.dto';
import { TranscriptRepository } from '../../repositories/transcript.repository';
import { DIARIZE_QUEUE } from '../diarize/diarize.processor';
import type { DiarizeJobData } from '../diarize/dto/diarize-job.dto';
import { SUMMARIZE_QUEUE } from '../summarize/summarize.processor';
import type { SummarizeJobData } from '../summarize/dto/summarize-job.dto';
import { PiiSanitizerService } from '../../common/pii-sanitizer/pii-sanitizer.service';

@Injectable()
export class TranscribeService {
  private readonly logger = new Logger(TranscribeService.name);

  constructor(
    @Inject(STT_ADAPTER) private readonly stt: SttAdapter,
    private readonly transcriptRepository: TranscriptRepository,
    @InjectQueue(DIARIZE_QUEUE) private readonly diarizeQueue: Queue<DiarizeJobData>,
    @InjectQueue(SUMMARIZE_QUEUE) private readonly summarizeQueue: Queue<SummarizeJobData>,
    private readonly piiSanitizer: PiiSanitizerService,
  ) {}

  async run(data: TranscribeJobData, job?: Job): Promise<TranscribeJobResult> {
    this.logger.log(
      `transcribe.run meeting=${data.meetingId} asset=${data.audioAssetId} lang=${data.language}`,
    );

    const sttResult = await this.stt.transcribe(data.storageKey, data.language, job);

    // Persist transcript to DB: create a new version, then batch-insert segments.
    const version = await this.transcriptRepository.createVersion({
      meetingId: data.meetingId,
    });

    const segmentInputs = sttResult.segments.map((seg) => ({
      versionId: version.id,
      meetingId: data.meetingId,
      startMs: Math.round(seg.start * 1000),
      endMs: Math.round(seg.end * 1000),
      // LLM-INPUT-BARRIER: sanitize PII before persisting transcript text to DB.
      text: this.piiSanitizer.sanitize(seg.text),
    }));

    const { count } = await this.transcriptRepository.createSegments(segmentInputs);
    this.logger.log(
      `transcript persisted meeting=${data.meetingId} version=${version.id} segments=${count}`,
    );

    // Enqueue diarize job so the diarize worker can correlate speaker segments
    // against the stored transcript.
    await this.diarizeQueue.add('diarize', {
      meetingId: data.meetingId,
      audioAssetId: data.audioAssetId,
      transcriptVersionId: version.id,
    });
    this.logger.log(
      `diarize job enqueued meeting=${data.meetingId} transcriptVersion=${version.id}`,
    );

    // Enqueue summarize job so the summarize worker can generate a meeting summary
    // from the persisted transcript. Runs in parallel with diarize.
    await this.summarizeQueue.add('summarize', {
      meetingId: data.meetingId,
      transcriptVersionId: version.id,
    });
    this.logger.log(
      `summarize job enqueued meeting=${data.meetingId} transcriptVersion=${version.id}`,
    );

    return {
      segments: sttResult.segments,
    };
  }
}
