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
  UseGuards
} from '@nestjs/common'
import {
  CreateShareLinkRequestSchema,
  type CreateShareLinkRequest,
  type ShareLinkResponse,
  type SharedMeetingResponse
} from '@meetflow/shared-types'
import { SharesService } from './shares.service'
import { ZodValidationPipe } from '../auth/dto/zod-validation.pipe'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { CurrentUser } from '../auth/decorators/current-user.decorator'

/**
 * Authenticated endpoints for managing share links.
 */
@Controller('meetings')
@UseGuards(JwtAuthGuard)
export class SharesController {
  constructor(private readonly shares: SharesService) {}

  @Post(':id/shares')
  @HttpCode(HttpStatus.CREATED)
  async createShareLink(
    @CurrentUser('id') ownerId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body(new ZodValidationPipe(CreateShareLinkRequestSchema)) body: CreateShareLinkRequest
  ): Promise<ShareLinkResponse> {
    return this.shares.createShareLink(id, ownerId, body)
  }

  @Get(':id/shares')
  async getShareLinks(
    @CurrentUser('id') ownerId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string
  ): Promise<ShareLinkResponse[]> {
    return this.shares.getShareLinks(id, ownerId)
  }
}

/**
 * Authenticated endpoint for revoking a share link.
 */
@Controller('shares')
@UseGuards(JwtAuthGuard)
export class SharesManageController {
  constructor(private readonly shares: SharesService) {}

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async revokeShareLink(
    @CurrentUser('id') ownerId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string
  ): Promise<void> {
    await this.shares.revokeShareLink(id, ownerId)
  }
}

/**
 * Public endpoint — no auth required. Access is gated by the share token.
 */
@Controller('shared')
export class SharedController {
  constructor(private readonly shares: SharesService) {}

  @Get(':token')
  async getSharedMeeting(
    @Param('token') token: string
  ): Promise<SharedMeetingResponse> {
    return this.shares.getSharedMeeting(token)
  }
}
