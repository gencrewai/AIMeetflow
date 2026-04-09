import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaClient } from '@prisma/client';

/**
 * PrismaService (worker) — single NestJS-managed PrismaClient instance for the worker.
 *
 * Shares the same @prisma/client generated from apps/api/prisma/schema.prisma.
 * The schema is co-located with the api package; worker reads the generated types
 * from the hoisted node_modules/@prisma/client.
 *
 * Per 02-code: only repositories may inject this service.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor(config: ConfigService) {
    const databaseUrl = config.get<string>('DATABASE_URL');
    if (!databaseUrl) {
      throw new Error(
        'DATABASE_URL is not set in worker env. Check apps/worker/.env or root .env.'
      );
    }
    super({ datasources: { db: { url: databaseUrl } } });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
    this.logger.log('Prisma (worker) connected');
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
