import { Injectable, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
import { getRedisConnectionOptions } from '@app/shared/utils/redis-config';
import { WebhookDedupPort } from '../application/ports/webhook-dedup.port';

@Injectable()
export class RedisWebhookDedup implements WebhookDedupPort, OnModuleDestroy {
  private readonly redis = new Redis(
    getRedisConnectionOptions({
      lazyConnect: true,
      maxRetriesPerRequest: 3,
    }),
  );

  async claim(key: string, ttlSeconds: number): Promise<boolean> {
    const result = await this.redis.set(key, '1', 'EX', ttlSeconds, 'NX');
    return result === 'OK';
  }

  async onModuleDestroy(): Promise<void> {
    await this.redis.quit().catch(() => undefined);
  }
}
