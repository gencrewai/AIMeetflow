import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { PrismaClient } from '@prisma/client'

/**
 * PrismaService — single NestJS-managed PrismaClient instance.
 *
 * Per 02-code: repositories are the ONLY layer that may inject this.
 * Controllers and services must never import PrismaClient directly.
 *
 * Lifecycle:
 *   - onModuleInit  → $connect (fail-fast if DB unreachable at boot)
 *   - onModuleDestroy → $disconnect (clean shutdown for BullMQ workers etc.)
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name)

  constructor() {
    super({
      // FIXME(S3): wire log events to pino / structured logger
      log: [
        { emit: 'event', level: 'warn' },
        { emit: 'event', level: 'error' }
      ]
    })
  }

  async onModuleInit(): Promise<void> {
    await this.$connect()
    this.logger.log('Prisma connected')
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect()
  }
}
