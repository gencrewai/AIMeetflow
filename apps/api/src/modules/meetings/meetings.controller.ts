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
  EditTranscriptRequestSchema,
  ListMeetingsQuerySchema,
  UpdateMeetingRequestSchema,
  UpdateSpeakerRequestSchema,
  type CreateMeetingRequest,
  type EditTranscriptRequest,
  type ListMeetingsQuery,
  type MeetingResponse,
  type SpeakerResponse,
  type UpdateMeetingRequest,
  type UpdateSpeakerRequest,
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

  // NOTE: parameter-level pipe on @Body — per FAIL-002, method-level @UsePipes
  // would also validate @CurrentUser('id') which is a plain string, not an object.
  @Patch(':id/transcript')
  async editTranscript(
    @CurrentUser('id') ownerId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body(new ZodValidationPipe(EditTranscriptRequestSchema)) body: EditTranscriptRequest,
  ): Promise<TranscriptResponse> {
    return this.meetings.editTranscript(id, ownerId, body.segments)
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

  @Patch(':id/speakers/:speakerId')
  async renameSpeaker(
    @CurrentUser('id') ownerId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Param('speakerId', new ParseUUIDPipe({ version: '4' })) speakerId: string,
    @Body(new ZodValidationPipe(UpdateSpeakerRequestSchema)) body: UpdateSpeakerRequest,
  ): Promise<SpeakerResponse> {
    return this.meetings.renameSpeaker(id, speakerId, ownerId, body.display_name)
  }

  @Get(':id/speakers')
  async getSpeakers(
    @CurrentUser('id') ownerId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string
  ): Promise<SpeakerResponse[]> {
    return this.meetings.getSpeakers(id, ownerId)
  }
}
