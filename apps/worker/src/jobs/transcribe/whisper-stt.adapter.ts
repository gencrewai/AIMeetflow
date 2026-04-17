import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import OpenAI from 'openai';
import { toFile } from 'openai/uploads';
import type { Job } from 'bullmq';
import type { SttAdapter, SttResult } from './stt.adapter';

/**
 * WhisperSttAdapter — production STT via OpenAI Audio Transcriptions API.
 *
 * Flow:
 *   1. Fetch audio bytes from MinIO using storage_key (passed as audioUrl)
 *   2. Send to OpenAI transcription model (verbose_json → segments with timestamps)
 *   3. Filter hallucinated segments (no_speech_prob > 0.4) + dedup loops
 *   4. Report BullMQ progress: 10% after fetch, 90% after transcription
 */
@Injectable()
export class WhisperSttAdapter implements SttAdapter {
  private readonly logger = new Logger(WhisperSttAdapter.name);
  private readonly openai: OpenAI;
  private readonly s3: S3Client;
  private readonly bucket: string;
  private readonly transcribeModel: string;

  constructor(config: ConfigService) {
    this.openai = new OpenAI({
      apiKey: config.getOrThrow<string>('OPENAI_API_KEY'),
    });

    this.s3 = new S3Client({
      endpoint: config.get<string>('MINIO_ENDPOINT') ?? 'http://localhost:9100',
      region: config.get<string>('MINIO_REGION') ?? 'us-east-1',
      credentials: {
        accessKeyId: config.get<string>('MINIO_ACCESS_KEY') ?? 'meetflow-local',
        secretAccessKey: config.get<string>('MINIO_SECRET_KEY') ?? 'meetflow-local-secret-change-me',
      },
      forcePathStyle: true,
      requestChecksumCalculation: 'WHEN_REQUIRED' as never,
      responseChecksumValidation: 'WHEN_REQUIRED' as never,
    });

    this.bucket = config.get<string>('MINIO_BUCKET') ?? 'meetflow-audio';
    this.transcribeModel = config.get<string>('OPENAI_BATCH_TRANSCRIBE_MODEL') ?? 'whisper-1';
  }

  async transcribe(storageKey: string, language: string, job?: Job): Promise<SttResult> {
    this.logger.log(`batch transcribe key=${storageKey} lang=${language} model=${this.transcribeModel}`);

    // 1. Download from MinIO
    await job?.updateProgress(10);
    const obj = await this.s3.send(new GetObjectCommand({
      Bucket: this.bucket,
      Key: storageKey,
    }));

    if (!obj.Body) throw new Error(`no body for key=${storageKey}`);

    // Stream → Buffer
    const chunks: Uint8Array[] = [];
    for await (const chunk of obj.Body as AsyncIterable<Uint8Array>) {
      chunks.push(chunk);
    }
    const buffer = Buffer.concat(chunks);
    this.logger.log(`downloaded ${buffer.length} bytes from MinIO`);

    await job?.updateProgress(30);

    // 2. Transcribe via OpenAI Audio API
    const filename = storageKey.split('/').pop() ?? 'audio.webm';
    const file = await toFile(buffer, filename, { type: 'audio/webm' });

    const transcription = await this.openai.audio.transcriptions.create({
      model: this.transcribeModel,
      file,
      language: language === 'ko' ? 'ko' : 'en',
      temperature: 0,
      prompt: language === 'ko'
        ? '한국어 회의 전사. 기술 용어(API, SDK, PR, Git, 배포, 스프린트) 포함.'
        : 'Meeting transcription in English.',
      response_format: 'verbose_json',
    });

    await job?.updateProgress(90);

    // 3. Filter + dedup
    let segments: Array<{ start: number; end: number; text: string }> = [];

    if (transcription.segments && transcription.segments.length > 0) {
      const filtered = transcription.segments.filter(
        (s) => (s.no_speech_prob ?? 0) < 0.4 && s.text.trim().length > 0,
      );
      segments = this.dedup(filtered).map((s) => ({
        start: s.start,
        end: s.end,
        text: s.text.trim(),
      }));
    } else {
      // Fallback: single segment with full text
      const text = (transcription.text ?? '').trim();
      if (text) segments = [{ start: 0, end: 0, text }];
    }

    await job?.updateProgress(100);
    this.logger.log(`whisper done segments=${segments.length}`);
    return { segments };
  }

  /** Remove consecutive duplicates and cap repeated sentences at 3 occurrences (hallucination guard). */
  private dedup<T extends { text: string }>(segs: T[]): T[] {
    const result: T[] = [];
    const counts = new Map<string, number>();
    for (const seg of segs) {
      if (result.length > 0 && result[result.length - 1].text === seg.text) continue;
      const count = counts.get(seg.text) ?? 0;
      if (count >= 3) continue;
      result.push(seg);
      counts.set(seg.text, count + 1);
    }
    return result;
  }
}
