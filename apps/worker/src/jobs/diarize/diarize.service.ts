import { Inject, Injectable, Logger } from '@nestjs/common';
import { DIARIZE_ADAPTER, type DiarizeAdapter } from './diarize.adapter';
import type { DiarizeJobData, DiarizeJobResult } from './dto/diarize-job.dto';

@Injectable()
export class DiarizeService {
  private readonly logger = new Logger(DiarizeService.name);

  constructor(@Inject(DIARIZE_ADAPTER) private readonly diarizer: DiarizeAdapter) {}

  async run(data: DiarizeJobData): Promise<DiarizeJobResult> {
    this.logger.log(`diarize.run meeting=${data.meetingId} asset=${data.audioAssetId}`);

    // FIXME(S2): resolve audioAssetId → signed audio URL via AssetRepository.
    const audioUrl = `asset://${data.audioAssetId}`;

    const result = await this.diarizer.diarize(audioUrl);

    // FIXME(S2): persist diarization result to DB via Prisma.
    return {
      speakers: result.speakers,
    };
  }
}
