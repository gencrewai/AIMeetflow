import { Injectable } from '@nestjs/common'
import type { User as PrismaUser } from '@prisma/client'
import type { UserProfileResponse } from '@meetflow/shared-types'
import { PrismaService } from '../../prisma/prisma.service'

@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<PrismaUser | null> {
    return this.prisma.user.findUnique({ where: { id } })
  }

  async updateName(id: string, name: string): Promise<PrismaUser> {
    return this.prisma.user.update({
      where: { id },
      data: { name }
    })
  }

  async updatePassword(id: string, passwordHash: string): Promise<PrismaUser> {
    return this.prisma.user.update({
      where: { id },
      data: { passwordHash }
    })
  }

  static toProfileResponse(row: PrismaUser): UserProfileResponse {
    return {
      id: row.id,
      email: row.email,
      name: row.name,
      role: row.role,
      created_at: row.createdAt.toISOString(),
    }
  }
}
