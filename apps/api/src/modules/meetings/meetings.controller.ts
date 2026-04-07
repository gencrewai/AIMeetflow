import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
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

// FIXME(S2): import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
// FIXME(S2): import { CurrentUser } from '../auth/decorators/current-user.decorator'

const STUB_OWNER_ID = '00000000-0000-0000-0000-000000000000'

@Controller('meetings')
export class MeetingsController {
  constructor(private readonly meetings: MeetingsService) {}

  // FIXME(S2): add @UseGuards(JwtAuthGuard) + ownership check
  @Post()
  @UsePipes(new ZodValidationPipe(CreateMeetingRequestSchema))
  async create(@Body() body: CreateMeetingRequest): Promise<MeetingResponse> {
    // FIXME(S2): replace STUB_OWNER_ID with @CurrentUser('id')
    return this.meetings.create(STUB_OWNER_ID, body)
  }

  // FIXME(S2): add @UseGuards(JwtAuthGuard) + scope query to current user
  @Get()
  async list(
    @Query(new ZodValidationPipe(ListMeetingsQuerySchema)) query: ListMeetingsQuery
  ): Promise<MeetingResponse[]> {
    // FIXME(S2): replace STUB_OWNER_ID with @CurrentUser('id')
    return this.meetings.list(STUB_OWNER_ID, query)
  }

  // FIXME(S2): add @UseGuards(JwtAuthGuard) + ownership check on the meeting id
  @Get(':id')
  async findOne(@Param('id') id: string): Promise<MeetingResponse> {
    // FIXME(S2): replace STUB_OWNER_ID with @CurrentUser('id')
    return this.meetings.findOne(id, STUB_OWNER_ID)
  }
}
