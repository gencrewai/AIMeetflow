import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Sse,
  UseGuards,
  type MessageEvent
} from '@nestjs/common'
import { map, merge, interval, type Observable } from 'rxjs'
import {
  RequestUploadUrlSchema,
  type RequestUploadUrl,
  type UploadUrlResponse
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
    private readonly events: AudioEventsService
  ) {}

  @Post('upload-url')
  async requestUploadUrl(
    @CurrentUser('id') ownerId: string,
    @Body(new ZodValidationPipe(RequestUploadUrlSchema)) body: RequestUploadUrl
  ): Promise<UploadUrlResponse> {
    return this.audio.createUploadUrl(ownerId, body)
  }

  @Post(':id/transcribe')
  async startTranscription(
    @CurrentUser('id') ownerId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string
  ): Promise<StartTranscriptionResponse> {
    return this.audio.startTranscription(id, ownerId)
  }

  // SSE stream for a specific audio asset. Merges real BullMQ QueueEvents
  // (active/progress/completed/failed) with a 25s heartbeat so intermediaries
  // don't close the connection during quiet periods.
  //
  // FIXME(S5): scope by JWT — currently guarded at class level via JwtAuthGuard,
  // but no per-audio ownership check. Add once SSE auth is formalized.
  @Sse(':id/sse')
  streamProgress(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string
  ): Observable<MessageEvent> {
    const progress$ = this.events.streamFor(id).pipe(
      map((ev): MessageEvent => ({ type: ev.phase, data: ev }))
    )
    const heartbeat$ = interval(25_000).pipe(
      map((tick): MessageEvent => ({ type: 'heartbeat', data: { audioId: id, tick } }))
    )
    return merge(progress$, heartbeat$)
  }
}
