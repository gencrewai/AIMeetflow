import { Injectable, NotFoundException } from '@nestjs/common'
import type {
  AdminUserResponse,
  AuditLogQuery,
  AuditLogResponse,
  PaginationQuery,
  PaginationResponse,
  UpdateUserRoleRequest
} from '@meetflow/shared-types'
import { AdminRepository } from './admin.repository'
import { AuditService } from '../../common/audit/audit.service'

@Injectable()
export class AdminService {
  constructor(
    private readonly repo: AdminRepository,
    private readonly audit: AuditService,
  ) {}

  async listUsers(query: PaginationQuery): Promise<PaginationResponse<AdminUserResponse>> {
    const { items, total } = await this.repo.listUsers(query.page, query.limit)
    return { items, total, page: query.page, limit: query.limit }
  }

  async updateUserRole(
    userId: string,
    input: UpdateUserRoleRequest,
    adminId: string,
    ipAddress?: string
  ): Promise<AdminUserResponse> {
    try {
      const result = await this.repo.updateUserRole(userId, input.role)

      this.audit.log({
        userId: adminId,
        action: 'update_role',
        resource: 'user',
        resourceId: userId,
        metadata: { new_role: input.role },
        ipAddress: ipAddress ?? null,
      })

      return result
    } catch {
      throw new NotFoundException(`user not found: ${userId}`)
    }
  }

  async listAuditLogs(
    query: AuditLogQuery
  ): Promise<PaginationResponse<AuditLogResponse>> {
    const { items, total } = await this.repo.listAuditLogs({
      page: query.page,
      limit: query.limit,
      userId: query.user_id,
      action: query.action,
      resource: query.resource,
      from: query.from,
      to: query.to,
    })
    return { items, total, page: query.page, limit: query.limit }
  }
}
