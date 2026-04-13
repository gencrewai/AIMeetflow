import { Injectable, Logger } from '@nestjs/common'
import type { Prisma } from '@prisma/client'
import { PrismaService } from '../../prisma/prisma.service'

export interface AuditEntry {
  userId?: string | null
  action: string
  resource: string
  resourceId?: string | null
  metadata?: Record<string, unknown> | null
  ipAddress?: string | null
}

/**
 * AuditService — fire-and-forget audit log writer.
 *
 * Uses setImmediate to avoid blocking the request path.
 * Errors are logged but never propagated to callers.
 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name)

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Log an audit event asynchronously (fire-and-forget).
   */
  log(entry: AuditEntry): void {
    setImmediate(() => {
      this.prisma.auditLog
        .create({
          data: {
            userId: entry.userId ?? null,
            action: entry.action,
            resource: entry.resource,
            resourceId: entry.resourceId ?? null,
            metadata: (entry.metadata ?? undefined) as Prisma.InputJsonValue | undefined,
            ipAddress: entry.ipAddress ?? null,
          },
        })
        .catch((err: unknown) => {
          this.logger.error('Failed to write audit log', err)
        })
    })
  }
}
