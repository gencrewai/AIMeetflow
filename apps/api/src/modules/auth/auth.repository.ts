import { Injectable } from '@nestjs/common'
import type { UserResponse } from '@meetflow/shared-types'

/**
 * Auth repository — Prisma-backed user persistence layer.
 *
 * S1: stub only. All methods throw to make it obvious if any controller/service
 * accidentally reaches the persistence boundary before S2 wires up Prisma.
 *
 * 02-code rule: Controllers and services must never bypass this layer to
 * touch Prisma directly.
 */
@Injectable()
export class AuthRepository {
  async findByEmail(_email: string): Promise<UserResponse | null> {
    throw new Error('FIXME(S2): wire to PrismaService — findByEmail not implemented')
  }

  async create(_input: {
    email: string
    passwordHash: string
    name: string
  }): Promise<UserResponse> {
    throw new Error('FIXME(S2): wire to PrismaService — create not implemented')
  }
}
