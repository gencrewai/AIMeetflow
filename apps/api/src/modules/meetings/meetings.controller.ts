import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards
} from '@nestjs/common'
import {
  CreateMeetingRequestSchema,
  EditSummaryRequestSchema,
  EditTranscriptRequestSchema,
  ListMeetingsQuerySchema,
  RealtimeTranscriptRequestSchema,
  UpdateMeetingRequestSchema,
  type CreateMeetingRequest,
  type EditSummaryRequest,
  type EditTranscriptRequest,
  type ListMeetingsQuery,
  type MeetingResponse,
  type MeetingSummary,
  type RealtimeTranscriptRequest,
  type SpeakerResponse,
  type UpdateMeetingRequest
} from '@meetflow/shared-types'
import { MeetingsService, type SummaryResponse, type TranscriptResponse } from './meetings.service'
import { ZodValidationPipe } from '../auth/dto/zod-validation.pipe'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { CurrentUser } from '../auth/decorators/current-user.decorator'

@Controller('meetings')
@UseGuards(JwtAuthGuard)
export class MeetingsController {
  constructor(private readonly meetings: MeetingsService) {}

  // NOTE: ZodValidationPipe is attached at the @Body() parameter level — NOT
  // via @UsePipes() at the method level. @UsePipes is method-scoped and runs
  // the pipe against EVERY parameter, including @CurrentUser('id') which
  // resolves to a plain string user-id. Zod then fails at the root with
  // "Expected object, received string" before @Body() ever gets parsed.
  // (Empirically observed POST /meetings 400 — 2026-04-07.)
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @CurrentUser('id') ownerId: string,
    @Body(new ZodValidationPipe(CreateMeetingRequestSchema)) body: CreateMeetingRequest
  ): Promise<MeetingResponse> {
    return this.meetings.create(ownerId, body)
  }

  @Get()
  async list(
    @CurrentUser('id') ownerId: string,
    @Query(new ZodValidationPipe(ListMeetingsQuerySchema)) query: ListMeetingsQuery
  ): Promise<MeetingResponse[]> {
    return this.meetings.list(ownerId, query)
  }

  @Get(':id')
  async findOne(
    @CurrentUser('id') ownerId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string
  ): Promise<MeetingResponse> {
    return this.meetings.findOne(id, ownerId)
  }

  @Patch(':id')
  async update(
    @CurrentUser('id') ownerId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body(new ZodValidationPipe(UpdateMeetingRequestSchema)) body: UpdateMeetingRequest
  ): Promise<MeetingResponse> {
    return this.meetings.update(id, ownerId, body)
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @CurrentUser('id') ownerId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string
  ): Promise<void> {
    await this.meetings.softDelete(id, ownerId)
  }

  @Patch(':id/transcript')
  async editTranscript(
    @CurrentUser('id') ownerId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body(new ZodValidationPipe(EditTranscriptRequestSchema)) body: EditTranscriptRequest
  ): Promise<TranscriptResponse> {
    return this.meetings.editTranscript(id, ownerId, body)
  }

  @Get(':id/transcript')
  async getTranscript(
    @CurrentUser('id') ownerId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string
  ): Promise<TranscriptResponse | null> {
    return this.meetings.getTranscript(id, ownerId)
  }

  @Get(':id/summary')
  async getSummary(
    @CurrentUser('id') ownerId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string
  ): Promise<SummaryResponse> {
    return this.meetings.getSummary(id, ownerId)
  }

  @Patch(':id/summary')
  async editSummary(
    @CurrentUser('id') ownerId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body(new ZodValidationPipe(EditSummaryRequestSchema)) body: EditSummaryRequest
  ): Promise<MeetingSummary> {
    return this.meetings.editSummary(id, ownerId, body)
  }

  /**
   * Manually enqueue summary generation for a meeting.
   *
   * FAIL-002 guard: ParseUUIDPipe is attached at the @Param() level, NOT via
   * method-level @UsePipes, because @CurrentUser('id') is a plain string and
   * a method-level pipe would run it through ParseUUIDPipe as well.
   *
   * 202 Accepted — the job runs asynchronously on the worker.
   */
  @Post(':id/summarize')
  @HttpCode(HttpStatus.ACCEPTED)
  async summarize(
    @CurrentUser('id') ownerId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string
  ): Promise<{ status: 'enqueued'; transcript_version_id: string; job_id: string }> {
    return this.meetings.requestSummary(id, ownerId)
  }

  /**
   * Persist a realtime STT session (record-first flow) as a new
   * TranscriptVersion.
   *
   * FAIL-002 guard: pipes are PARAMETER-LEVEL only. Method-level @UsePipes
   * would apply to @CurrentUser('id') (plain string) and @Param('id')
   * (UUID string) as well as @Body, causing Zod to fail at the root. Mirrors
   * editTranscript's pattern exactly.
   */
  @Post(':id/realtime-transcript')
  @HttpCode(HttpStatus.OK)
  async saveRealtimeTranscript(
    @CurrentUser('id') ownerId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body(new ZodValidationPipe(RealtimeTranscriptRequestSchema)) body: RealtimeTranscriptRequest
  ): Promise<TranscriptResponse> {
    return this.meetings.saveRealtimeTranscript(id, ownerId, body.sentences)
  }

  @Get(':id/speakers')
  async getSpeakers(
    @CurrentUser('id') ownerId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string
  ): Promise<SpeakerResponse[]> {
    return this.meetings.getSpeakers(id, ownerId)
  }
}
