import { Injectable } from '@nestjs/common'
import type { AdminUserResponse, AuditLogResponse } from '@meetflow/shared-types'
import { PrismaService } from '../../prisma/prisma.service'

@Injectable()
export class AdminRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listUsers(page: number, limit: number): Promise<{ items: AdminUserResponse[]; total: number }> {
    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { _count: { select: { meetings: true } } },
      }),
      this.prisma.user.count(),
    ])

    const items: AdminUserResponse[] = rows.map(row => ({
      id: row.id,
      email: row.email,
      name: row.name,
      role: row.role,
      created_at: row.createdAt.toISOString(),
      meeting_count: row._count.meetings,
    }))

    return { items, total }
  }

  async updateUserRole(userId: string, role: 'user' | 'admin'): Promise<AdminUserResponse> {
    const row = await this.prisma.user.update({
      where: { id: userId },
      data: { role },
      include: { _count: { select: { meetings: true } } },
    })

    return {
      id: row.id,
      email: row.email,
      name: row.name,
      role: row.role,
      created_at: row.createdAt.toISOString(),
      meeting_count: row._count.meetings,
    }
  }

  async listAuditLogs(opts: {
    page: number
    limit: number
    userId?: string
    action?: string
    resource?: string
    from?: string
    to?: string
  }): Promise<{ items: AuditLogResponse[]; total: number }> {
    const where: Record<string, unknown> = {}
    if (opts.userId) where.userId = opts.userId
    if (opts.action) where.action = opts.action
    if (opts.resource) where.resource = opts.resource
    if (opts.from || opts.to) {
      where.createdAt = {
        ...(opts.from && { gte: new Date(opts.from) }),
        ...(opts.to && { lte: new Date(opts.to) }),
      }
    }

    const [rows, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        skip: (opts.page - 1) * opts.limit,
        take: opts.limit,
        orderBy: { createdAt: 'desc' },
        include: { user: { select: { email: true } } },
      }),
      this.prisma.auditLog.count({ where }),
    ])

    const items: AuditLogResponse[] = rows.map(row => ({
      id: row.id,
      user_id: row.userId,
      user_email: row.user?.email ?? null,
      action: row.action,
      resource: row.resource,
      resource_id: row.resourceId,
      metadata: row.metadata,
      ip_address: row.ipAddress,
      created_at: row.createdAt.toISOString(),
    }))

    return { items, total }
  }
}
