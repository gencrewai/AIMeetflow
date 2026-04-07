import { Logger } from '@nestjs/common';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import { DiarizeService } from './diarize.service';
import type { DiarizeJobData, DiarizeJobResult } from './dto/diarize-job.dto';

export const DIARIZE_QUEUE = 'diarize';

@Processor(DIARIZE_QUEUE)
export class DiarizeProcessor extends WorkerHost {
  private readonly logger = new Logger(DiarizeProcessor.name);

  constructor(private readonly diarizeService: DiarizeService) {
    super();
  }

  async process(job: Job<DiarizeJobData>): Promise<DiarizeJobResult> {
    this.logger.log(`diarize job started id=${job.id} meeting=${job.data.meetingId}`);
    try {
      const result = await this.diarizeService.run(job.data);
      this.logger.log(
        `diarize job done id=${job.id} speakers=${result.speakers.length}`,
      );
      return result;
    } catch (err) {
      this.logger.error(
        `diarize job failed id=${job.id} meeting=${job.data.meetingId}`,
        err as Error,
      );
      throw err;
    }
  }
}
