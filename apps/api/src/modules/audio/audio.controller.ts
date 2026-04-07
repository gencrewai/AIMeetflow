import {
  Body,
  Controller,
  Param,
  Post,
  Sse,
  UsePipes,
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

// FIXME(S2): import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'

interface StartTranscriptionResponse {
  jobId: string
}

@Controller('audio')
export class AudioController {
  constructor(private readonly audio: AudioService) {}

  // FIXME(S2): add @UseGuards(JwtAuthGuard) + verify caller owns the meeting
  @Post('upload-url')
  @UsePipes(new ZodValidationPipe(RequestUploadUrlSchema))
  async requestUploadUrl(
    @Body() body: RequestUploadUrl
  ): Promise<UploadUrlResponse> {
    return this.audio.createUploadUrl(body)
  }

  // FIXME(S2): add @UseGuards(JwtAuthGuard) + verify ownership of audio asset
  @Post(':id/transcribe')
  async startTranscription(
    @Param('id') id: string
  ): Promise<StartTranscriptionResponse> {
    return this.audio.startTranscription(id)
  }

  // FIXME(S2): add @UseGuards(JwtAuthGuard) + scope SSE stream to authorized callers
  // FIXME(S2): wire to BullMQ job progress events via Redis pub/sub
  @Sse(':id/sse')
  streamProgress(@Param('id') id: string): Observable<MessageEvent> {
    // S1 stub: emit a heartbeat every 5s so the web client can verify the wiring.
    return interval(5000).pipe(
      map((tick: number): MessageEvent => ({
        type: 'progress',
        data: {
          audioId: id,
          tick,
          status: 'stub',
          message: 'FIXME(S2): replace with real BullMQ job progress events'
        }
      }))
    )
  }
}
