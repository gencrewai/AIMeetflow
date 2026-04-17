import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
  Sse,
  UseGuards,
  type MessageEvent,
} from '@nestjs/common'
import type { Request } from 'express'
import { EMPTY, from, map, merge, mergeMap, interval, type Observable } from 'rxjs'
import {
  RequestUploadUrlSchema,
  type RequestUploadUrl,
  type UploadUrlResponse,
} from '@meetflow/shared-types'
import { AudioService } from './audio.service'
import { AudioEventsService } from './audio.events.service'
import { ZodValidationPipe } from '../auth/dto/zod-validation.pipe'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { CurrentUser } from '../auth/decorators/current-user.decorator'

interface StartTranscriptionResponse {
  jobId: string
}

// NOTE: ZodValidationPipe attached at the @Body() parameter level — NOT via
// @UsePipes() at the method level. See meetings.controller.ts for rationale
// and FAILURE_LOG.md FAIL-002.
@Controller('audio')
@UseGuards(JwtAuthGuard)
export class AudioController {
  constructor(
    private readonly audio: AudioService,
    private readonly events: AudioEventsService,
  ) {}

  @Post('upload-url')
  async requestUploadUrl(
    @CurrentUser('id') ownerId: string,
    @Body(new ZodValidationPipe(RequestUploadUrlSchema)) body: RequestUploadUrl,
  ): Promise<UploadUrlResponse> {
    return this.audio.createUploadUrl(ownerId, body)
  }

  // Server-side proxy upload — avoids CORS issues with MinIO presigned PUT URLs.
  // express.raw() middleware (registered in main.ts before express.json()) pre-parses
  // the binary body into req.body as a Buffer, so we read req.body directly.
  // If express.raw() hasn't run for some reason (body already consumed), fall back
  // to streaming.
  @Put(':id/upload')
  @HttpCode(HttpStatus.NO_CONTENT)
  async proxyUpload(
    @CurrentUser('id') ownerId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Req() req: Request,
  ): Promise<void> {
    const contentType = req.headers['content-type'] ?? 'audio/webm'
    let buffer: Buffer

    if (Buffer.isBuffer(req.body) && req.body.length > 0) {
      // express.raw() already parsed the body — fast path
      buffer = req.body
    } else {
      // Fallback: stream not yet consumed
      const chunks: Buffer[] = []
      await new Promise<void>((resolve, reject) => {
        req.on('data', (chunk: Buffer) => chunks.push(chunk))
        req.on('end', resolve)
        req.on('error', reject)
      })
      buffer = Buffer.concat(chunks)
    }

    await this.audio.proxyUpload(ownerId, id, buffer, contentType)
  }

  @Post(':id/transcribe')
  async startTranscription(
    @CurrentUser('id') ownerId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ): Promise<StartTranscriptionResponse> {
    return this.audio.startTranscription(id, ownerId)
  }

  // SSE stream for a specific audio asset. Merges real BullMQ QueueEvents
  // (active/progress/completed/failed) with a 25s heartbeat so intermediaries
  // don't close the connection during quiet periods.
  @Sse(':id/sse')
  streamProgress(
    @CurrentUser('id') ownerId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ): Observable<MessageEvent> {
    // Ownership check: throws NotFoundException if the audio asset does not
    // belong to the authenticated user, preventing cross-user progress leaks.
    const ownership$ = from(this.audio.getAssetForOwner(id, ownerId)).pipe(mergeMap(() => EMPTY))
    const progress$ = this.events
      .streamFor(id)
      .pipe(map((ev): MessageEvent => ({ type: ev.phase, data: ev })))
    const heartbeat$ = interval(25_000).pipe(
      map((tick): MessageEvent => ({ type: 'heartbeat', data: { audioId: id, tick } })),
    )
    return merge(ownership$, progress$, heartbeat$)
  }
}
