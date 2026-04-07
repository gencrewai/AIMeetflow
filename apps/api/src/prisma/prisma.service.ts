import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { PrismaClient } from '@prisma/client'

/**
 * PrismaService — single NestJS-managed PrismaClient instance.
 *
 * Per 02-code: repositories are the ONLY layer that may inject this.
 * Controllers and services must never import PrismaClient directly.
 *
 * Why we inject ConfigService AND pass datasources.db.url explicitly:
 *   PrismaClient captures `process.env.DATABASE_URL` at construction time
 *   (not at $connect time). NestJS DI does NOT guarantee that ConfigModule's
 *   dotenv side-effect runs before unrelated providers are instantiated.
 *   Injecting ConfigService creates an explicit dependency edge so Nest
 *   instantiates ConfigService first, AND we read the value through it
 *   instead of relying on process.env timing.
 *
 * Lifecycle:
 *   - onModuleInit  → $connect (fail-fast if DB unreachable at boot)
 *   - onModuleDestroy → $disconnect (clean shutdown for BullMQ workers etc.)
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name)

  constructor(config: ConfigService) {
    const databaseUrl = config.get<string>('DATABASE_URL')
    if (!databaseUrl) {
      throw new Error(
        'DATABASE_URL is not set. Check apps/api/.env exists and that main.ts env sanitization ran before NestFactory.'
      )
    }
    // Defense in depth: main.ts sanitize loop should have stripped surrounding
    // quotes before we ever got here. If it didn't, fail with a directive error
    // message that points the next debugger straight at the root cause instead
    // of letting PrismaClient throw an opaque "URL must start with postgresql://".
    // See FAILURE_LOG.md FAIL-001, AI_AGENT_FAILURE_CASEBOOK.md Lesson 3.
    if (databaseUrl.startsWith('"') || databaseUrl.startsWith("'")) {
      throw new Error(
        'DATABASE_URL has surrounding quotes — pnpm quoted-value bug detected. ' +
          'apps/api/src/main.ts env sanitize loop should have stripped this. ' +
          'See FAILURE_LOG.md FAIL-001 and docs/guide/AI_AGENT_FAILURE_CASEBOOK.md Lesson 3.'
      )
    }
    super({
      datasources: { db: { url: databaseUrl } },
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
