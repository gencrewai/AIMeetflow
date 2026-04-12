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
  UseGuards,
} from '@nestjs/common'
import {
  CreateShareLinkRequestSchema,
  type CreateShareLinkRequest,
  type ShareLinkResponse,
  type SharedMeetingResponse,
} from '@meetflow/shared-types'
import { SharesService } from './shares.service'
import { ZodValidationPipe } from '../auth/dto/zod-validation.pipe'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { CurrentUser } from '../auth/decorators/current-user.decorator'

/**
 * Authenticated share-link endpoints — JWT required.
 *
 * Routes:
 *   POST   /meetings/:id/shares — create a share link (owner only)
 *   GET    /meetings/:id/shares — list share links for a meeting (owner only)
 *   DELETE /shares/:id          — revoke a share link (creator only)
 */
@Controller()
@UseGuards(JwtAuthGuard)
export class SharesController {
  constructor(private readonly shares: SharesService) {}

  // NOTE: parameter-level pipe on @Body — per FAIL-002
  @Post('meetings/:id/shares')
  @HttpCode(HttpStatus.CREATED)
  async create(
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) meetingId: string,
    @Body(new ZodValidationPipe(CreateShareLinkRequestSchema))
    body: CreateShareLinkRequest,
  ): Promise<ShareLinkResponse> {
    return this.shares.createShareLink(meetingId, userId, body)
  }

  @Get('meetings/:id/shares')
  async list(
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) meetingId: string,
  ): Promise<ShareLinkResponse[]> {
    return this.shares.getShareLinks(meetingId, userId)
  }

  @Delete('shares/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async revoke(
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ): Promise<void> {
    await this.shares.revokeShareLink(id, userId)
  }
}

/**
 * Public shared-meeting endpoint — NO JWT required.
 *
 * GET /shared/:token — view a meeting via share link token
 *
 * Separated from SharesController to avoid class-level @UseGuards(JwtAuthGuard).
 */
@Controller('shared')
export class SharedController {
  constructor(private readonly shares: SharesService) {}

  @Get(':token')
  async getShared(
    @Param('token') token: string,
  ): Promise<SharedMeetingResponse> {
    return this.shares.getSharedMeeting(token)
  }
}
