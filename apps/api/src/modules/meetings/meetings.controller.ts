import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
  UsePipes
} from '@nestjs/common'
import {
  CreateMeetingRequestSchema,
  ListMeetingsQuerySchema,
  type CreateMeetingRequest,
  type ListMeetingsQuery,
  type MeetingResponse
} from '@meetflow/shared-types'
import { MeetingsService } from './meetings.service'
import { ZodValidationPipe } from '../auth/dto/zod-validation.pipe'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { CurrentUser } from '../auth/decorators/current-user.decorator'

@Controller('meetings')
@UseGuards(JwtAuthGuard)
export class MeetingsController {
  constructor(private readonly meetings: MeetingsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UsePipes(new ZodValidationPipe(CreateMeetingRequestSchema))
  async create(
    @CurrentUser('id') ownerId: string,
    @Body() body: CreateMeetingRequest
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

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @CurrentUser('id') ownerId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string
  ): Promise<void> {
    await this.meetings.softDelete(id, ownerId)
  }
}
