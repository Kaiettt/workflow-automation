import type { RedisOptions } from 'ioredis';

export function getRedisConnectionOptions(
  overrides: Partial<RedisOptions> = {},
): RedisOptions {
  const redisUrl = process.env['REDIS_URL']?.trim();
  if (redisUrl) {
    const parsed = new URL(redisUrl);
    const dbText = parsed.pathname.replace(/^\//, '');
    const db = dbText ? Number(dbText) : undefined;
    return {
      host: parsed.hostname,
      port: parsed.port ? parseInt(parsed.port, 10) : 6379,
      ...(parsed.username
        ? { username: decodeURIComponent(parsed.username) }
        : {}),
      ...(parsed.password
        ? { password: decodeURIComponent(parsed.password) }
        : {}),
      ...(db !== undefined && Number.isInteger(db) ? { db } : {}),
      ...(parsed.protocol === 'rediss:' ? { tls: {} } : {}),
      ...overrides,
    };
  }

  return {
    host: process.env['REDIS_HOST'] || 'localhost',
    port: parseInt(process.env['REDIS_PORT'] || '6379', 10),
    password: process.env['REDIS_PASSWORD'] || undefined,
    ...(process.env['REDIS_TLS'] === 'true' ? { tls: {} } : {}),
    ...overrides,
  };
}
