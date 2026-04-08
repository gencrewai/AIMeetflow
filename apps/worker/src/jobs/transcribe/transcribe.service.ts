import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import { STT_ADAPTER, type SttAdapter } from './stt.adapter';
import type { TranscribeJobData, TranscribeJobResult } from './dto/transcribe-job.dto';

@Injectable()
export class TranscribeService {
  private readonly logger = new Logger(TranscribeService.name);

  constructor(@Inject(STT_ADAPTER) private readonly stt: SttAdapter) {}

  async run(data: TranscribeJobData, job?: Job): Promise<TranscribeJobResult> {
    this.logger.log(
      `transcribe.run meeting=${data.meetingId} asset=${data.audioAssetId} lang=${data.language}`,
    );

    // FIXME(S5): resolve audioAssetId → signed audio URL via AssetRepository.
    const audioUrl = `asset://${data.audioAssetId}`;

    const sttResult = await this.stt.transcribe(audioUrl, data.language, job);

    // FIXME(S5): persist transcript to DB via Prisma (TranscriptVersionRepository).
    return {
      segments: sttResult.segments,
    };
  }
}
