import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import Redis from 'ioredis'

const PREFIX = 'refresh_bl:'

@Injectable()
export class RedisBlacklistService implements OnModuleDestroy {
  private readonly redis: Redis
  private readonly logger = new Logger(RedisBlacklistService.name)

  constructor(config: ConfigService) {
    this.redis = new Redis(config.getOrThrow<string>('REDIS_URL'))
  }

  async isBlacklisted(jti: string): Promise<boolean> {
    return (await this.redis.exists(`${PREFIX}${jti}`)) === 1
  }

  async blacklist(jti: string, ttlSeconds: number): Promise<void> {
    await this.redis.set(`${PREFIX}${jti}`, '1', 'EX', ttlSeconds)
    this.logger.debug(`blacklisted jti=${jti} ttl=${ttlSeconds}s`)
  }

  async onModuleDestroy(): Promise<void> {
    await this.redis.quit()
  }
}
