import {
  Body,
  Controller,
  Get,
  Patch,
  UseGuards,
} from '@nestjs/common'
import {
  UpdateProfileRequestSchema,
  type UpdateProfileRequest,
  type UserProfileResponse,
} from '@meetflow/shared-types'
import { UsersService } from './users.service'
import { ZodValidationPipe } from '../auth/dto/zod-validation.pipe'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { CurrentUser } from '../auth/decorators/current-user.decorator'

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('me')
  async getProfile(
    @CurrentUser('id') userId: string,
  ): Promise<UserProfileResponse> {
    return this.users.getProfile(userId)
  }

  // NOTE: parameter-level pipe on @Body — per FAIL-002, method-level @UsePipes
  // would also validate @CurrentUser('id') which is a plain string, not an object.
  @Patch('me')
  async updateProfile(
    @CurrentUser('id') userId: string,
    @Body(new ZodValidationPipe(UpdateProfileRequestSchema)) body: UpdateProfileRequest,
  ): Promise<UserProfileResponse> {
    return this.users.updateProfile(userId, body)
  }
}
