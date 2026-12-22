import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
import { getRedisConnectionOptions } from '@app/shared/utils/redis-config';
import { RefreshTokenRepository } from '../../domain/repositories/refresh-token.repository';

@Injectable()
export class RedisRefreshTokenRepository
  implements RefreshTokenRepository, OnModuleDestroy
{
  private readonly logger = new Logger(RedisRefreshTokenRepository.name);
  private readonly redis: Redis;

  constructor() {
    const options = getRedisConnectionOptions({
      lazyConnect: true,
      maxRetriesPerRequest: 3,
    });
    const host = options.host ?? 'localhost';
    const port = options.port ?? 6379;

    this.redis = new Redis(options);

    this.redis
      .connect()
      .then(() => {
        this.logger.log(
          `Connected to Redis at ${host}:${port} for Refresh Token storage`,
        );
      })
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : String(err);
        this.logger.error(
          `Failed to connect to Redis at ${host}:${port}: ${msg}`,
        );
      });
  }

  async onModuleDestroy() {
    await this.redis.quit();
  }

  private getKey(userId: string): string {
    return `refresh_token:${userId}`;
  }

  async save(userId: string, token: string, ttlSeconds: number): Promise<void> {
    const key = this.getKey(userId);
    await this.redis.set(key, token, 'EX', ttlSeconds);
  }

  async validate(userId: string, token: string): Promise<boolean> {
    const key = this.getKey(userId);
    const storedToken = await this.redis.get(key);
    return storedToken === token;
  }

  async rotate(
    userId: string,
    current: string,
    replacement: string,
    ttlSeconds: number,
  ): Promise<boolean> {
    const updated = await this.redis.eval(
      "if redis.call('get', KEYS[1]) ~= ARGV[1] then return 0 end redis.call('set', KEYS[1], ARGV[2], 'EX', ARGV[3]) return 1",
      1,
      this.getKey(userId),
      current,
      replacement,
      ttlSeconds,
    );
    return updated === 1;
  }

  async revoke(userId: string): Promise<void> {
    const key = this.getKey(userId);
    await this.redis.del(key);
  }

  async revokeBefore(userId: string, sessionVersion: number): Promise<void> {
    const key = this.getKey(userId);
    const token = await this.redis.get(key);
    if (!token) return;
    let version = -1;
    try {
      const payload: unknown = JSON.parse(
        Buffer.from(token.split('.')[1], 'base64url').toString(),
      );
      if (
        payload &&
        typeof payload === 'object' &&
        'sessionVersion' in payload &&
        typeof payload.sessionVersion === 'number'
      )
        version = payload.sessionVersion;
    } catch {
      /* Legacy/malformed stored tokens are revoked. */
    }
    if (version >= sessionVersion) return;
    await this.redis.eval(
      "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end",
      1,
      key,
      token,
    );
  }
}
