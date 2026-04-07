import { Injectable } from '@nestjs/common'
import type { User as PrismaUser } from '@prisma/client'
import type { UserResponse } from '@meetflow/shared-types'
import { PrismaService } from '../../prisma/prisma.service'

/**
 * Internal row shape carried inside the auth module.
 *
 * IMPORTANT: passwordHash MUST NEVER cross the controller boundary. Only
 * AuthRepository.toUserResponse() (the static mapper) is allowed to flow back
 * to clients — it strips the hash and ISO-formats createdAt.
 */
export interface AuthUserRow {
  id: string
  email: string
  passwordHash: string
  name: string
  role: 'user' | 'admin'
  createdAt: Date
}

/**
 * Auth repository — Prisma-backed user persistence layer.
 *
 * 02-code rule: Controllers and services must never bypass this layer to
 * touch Prisma directly.
 */
@Injectable()
export class AuthRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByEmail(email: string): Promise<AuthUserRow | null> {
    const row = await this.prisma.user.findUnique({ where: { email } })
    return row ? this.toAuthUserRow(row) : null
  }

  async findById(id: string): Promise<AuthUserRow | null> {
    const row = await this.prisma.user.findUnique({ where: { id } })
    return row ? this.toAuthUserRow(row) : null
  }

  async create(input: {
    email: string
    passwordHash: string
    name: string
  }): Promise<AuthUserRow> {
    const row = await this.prisma.user.create({
      data: {
        email: input.email,
        passwordHash: input.passwordHash,
        name: input.name
      }
    })
    return this.toAuthUserRow(row)
  }

  /**
   * Static mapper — the ONLY sanctioned way to expose a user row to the
   * controller layer. Strips passwordHash, normalizes createdAt to ISO string.
   */
  static toUserResponse(row: AuthUserRow): UserResponse {
    return {
      id: row.id,
      email: row.email,
      name: row.name,
      role: row.role,
      created_at: row.createdAt.toISOString()
    }
  }

  private toAuthUserRow(row: PrismaUser): AuthUserRow {
    return {
      id: row.id,
      email: row.email,
      passwordHash: row.passwordHash,
      name: row.name,
      role: row.role,
      createdAt: row.createdAt
    }
  }
}
