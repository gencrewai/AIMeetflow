import { Logger } from '@nestjs/common';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import { SummarizeService } from './summarize.service';
import type { SummarizeJobData, SummarizeJobResult } from './dto/summarize-job.dto';

export const SUMMARIZE_QUEUE = 'summarize';

@Processor(SUMMARIZE_QUEUE)
export class SummarizeProcessor extends WorkerHost {
  private readonly logger = new Logger(SummarizeProcessor.name);

  constructor(private readonly summarizeService: SummarizeService) {
    super();
  }

  async process(job: Job<SummarizeJobData>): Promise<SummarizeJobResult> {
    this.logger.log(`summarize job started id=${job.id} meeting=${job.data.meetingId}`);
    try {
      const result = await this.summarizeService.run(job.data);
      this.logger.log(
        `summarize job done id=${job.id} actionItems=${result.actionItems.length}`,
      );
      return result;
    } catch (err) {
      this.logger.error(
        `summarize job failed id=${job.id} meeting=${job.data.meetingId}`,
        err as Error,
      );
      throw err;
    }
  }
}
