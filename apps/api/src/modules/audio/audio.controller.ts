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
import { interval, map, type Observable } from 'rxjs'
import {
  RequestUploadUrlSchema,
  type RequestUploadUrl,
  type UploadUrlResponse
} from '@meetflow/shared-types'
import { AudioService } from './audio.service'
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
  constructor(private readonly audio: AudioService) {}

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

  // FIXME(S4): wire to BullMQ job progress events via Redis pub/sub
  @Sse(':id/sse')
  streamProgress(@Param('id') id: string): Observable<MessageEvent> {
    // Heartbeat every 5s until real job events land.
    return interval(5000).pipe(
      map((tick: number): MessageEvent => ({
        type: 'progress',
        data: {
          audioId: id,
          tick,
          status: 'stub',
          message: 'FIXME(S4): replace with real BullMQ job progress events'
        }
      }))
    )
  }
}
