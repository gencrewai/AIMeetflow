import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  Req,
  UseGuards
} from '@nestjs/common'
import type { Request } from 'express'
import {
  AuditLogQuerySchema,
  PaginationQuerySchema,
  UpdateRealtimeSttConfigRequestSchema,
  UpdateUserRoleRequestSchema,
  type AdminUserResponse,
  type AdminRealtimeSttConfigResponse,
  type AuditLogQuery,
  type AuditLogResponse,
  type PaginationQuery,
  type PaginationResponse,
  type UpdateRealtimeSttConfigRequest,
  type UpdateUserRoleRequest
} from '@meetflow/shared-types'
import { AdminService } from './admin.service'
import { ZodValidationPipe } from '../auth/dto/zod-validation.pipe'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AdminGuard } from '../../guards/admin.guard'
import { CurrentUser } from '../auth/decorators/current-user.decorator'

@Controller('admin')
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('users')
  async listUsers(
    @Query(new ZodValidationPipe(PaginationQuerySchema)) query: PaginationQuery
  ): Promise<PaginationResponse<AdminUserResponse>> {
    return this.admin.listUsers(query)
  }

  @Patch('users/:id/role')
  async updateUserRole(
    @CurrentUser('id') adminId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body(new ZodValidationPipe(UpdateUserRoleRequestSchema)) body: UpdateUserRoleRequest,
    @Req() req: Request
  ): Promise<AdminUserResponse> {
    return this.admin.updateUserRole(id, body, adminId, req.ip)
  }

  @Get('audit-logs')
  async listAuditLogs(
    @Query(new ZodValidationPipe(AuditLogQuerySchema)) query: AuditLogQuery
  ): Promise<PaginationResponse<AuditLogResponse>> {
    return this.admin.listAuditLogs(query)
  }

  @Get('stt/realtime')
  async getRealtimeSttConfig(): Promise<AdminRealtimeSttConfigResponse> {
    return this.admin.getRealtimeSttConfig()
  }

  @Patch('stt/realtime')
  async updateRealtimeSttConfig(
    @CurrentUser('id') adminId: string,
    @Body(new ZodValidationPipe(UpdateRealtimeSttConfigRequestSchema)) body: UpdateRealtimeSttConfigRequest,
    @Req() req: Request
  ): Promise<AdminRealtimeSttConfigResponse> {
    return this.admin.updateRealtimeSttConfig(body, adminId, req.ip)
  }
}
