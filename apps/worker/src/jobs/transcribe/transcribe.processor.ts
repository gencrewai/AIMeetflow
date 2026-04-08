import { Logger } from '@nestjs/common';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import { TranscribeService } from './transcribe.service';
import type { TranscribeJobData, TranscribeJobResult } from './dto/transcribe-job.dto';

export const TRANSCRIBE_QUEUE = 'transcribe';

@Processor(TRANSCRIBE_QUEUE)
export class TranscribeProcessor extends WorkerHost {
  private readonly logger = new Logger(TranscribeProcessor.name);

  constructor(private readonly transcribeService: TranscribeService) {
    super();
  }

  async process(job: Job<TranscribeJobData>): Promise<TranscribeJobResult> {
    this.logger.log(`transcribe job started id=${job.id} meeting=${job.data.meetingId}`);
    try {
      const result = await this.transcribeService.run(job.data, job);
      this.logger.log(
        `transcribe job done id=${job.id} segments=${result.segments.length}`,
      );
      return result;
    } catch (err) {
      // Log + rethrow so BullMQ applies its configured retry/backoff policy.
      this.logger.error(
        `transcribe job failed id=${job.id} meeting=${job.data.meetingId}`,
        err as Error,
      );
      throw err;
    }
  }
}
