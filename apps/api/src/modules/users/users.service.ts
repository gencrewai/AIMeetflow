import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { hash, verify } from '@node-rs/argon2'
import type { UpdateProfileRequest, UserProfileResponse } from '@meetflow/shared-types'
import { UsersRepository } from './users.repository'

const ARGON2_OPTIONS = {
  algorithm: 2,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1
} as const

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
    input: UpdateProfileRequest
  ): Promise<UserProfileResponse> {
    const user = await this.repo.findById(userId)
    if (!user) throw new NotFoundException('user not found')

    if (input.name) {
      await this.repo.updateName(userId, input.name)
    }

    if (input.new_password && input.current_password) {
      const ok = await verify(
        user.passwordHash,
        input.current_password,
        ARGON2_OPTIONS
      ).catch(() => false)

      if (!ok) {
        throw new BadRequestException('current password is incorrect')
      }

      const newHash = await hash(input.new_password, ARGON2_OPTIONS)
      await this.repo.updatePassword(userId, newHash)
    }

    const updated = await this.repo.findById(userId)
    if (!updated) throw new NotFoundException('user not found')
    return UsersRepository.toProfileResponse(updated)
  }
}
