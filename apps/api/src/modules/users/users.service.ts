import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common'
import { hash, verify } from '@node-rs/argon2'
import type { UpdateProfileRequest, UserProfileResponse } from '@meetflow/shared-types'
import { UsersRepository } from './users.repository'

/**
 * argon2id parameters — must match auth.service.ts (OWASP 2023 minimum).
 * Kept as a local constant to avoid circular dependency on AuthService.
 */
const ARGON2_OPTIONS = {
  algorithm: 2,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
} as const

/**
 * Users service — profile read/update operations.
 *
 * Password changes verify current_password before applying new_password,
 * using the same argon2id parameters as auth.service.ts.
 */
@Injectable()
export class UsersService {
  constructor(private readonly repo: UsersRepository) {}

  async getProfile(userId: string): Promise<UserProfileResponse> {
    const user = await this.repo.findById(userId)
    if (!user) throw new NotFoundException('user not found')
    return UsersRepository.toProfileResponse(user)
  }

  async updateProfile(
    userId: string,
    input: UpdateProfileRequest,
  ): Promise<UserProfileResponse> {
    const user = await this.repo.findById(userId)
    if (!user) throw new NotFoundException('user not found')

    // Handle name update
    if (input.name !== undefined) {
      await this.repo.updateName(userId, input.name)
    }

    // Handle password change
    if (input.new_password) {
      if (!input.current_password) {
        throw new BadRequestException(
          'current_password is required when changing password',
        )
      }

      const currentValid = await verify(
        user.passwordHash,
        input.current_password,
        ARGON2_OPTIONS,
      ).catch(() => false)

      if (!currentValid) {
        throw new UnauthorizedException('current password is incorrect')
      }

      const newHash = await hash(input.new_password, ARGON2_OPTIONS)
      await this.repo.updatePassword(userId, newHash)
    }

    // Return updated profile
    const updated = await this.repo.findById(userId)
    if (!updated) throw new NotFoundException('user not found')
    return UsersRepository.toProfileResponse(updated)
  }
}
