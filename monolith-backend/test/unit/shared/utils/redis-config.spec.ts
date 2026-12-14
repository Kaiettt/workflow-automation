import { getRedisConnectionOptions } from '@app/shared/utils/redis-config';

describe('getRedisConnectionOptions', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env['REDIS_URL'];
    delete process.env['REDIS_HOST'];
    delete process.env['REDIS_PORT'];
    delete process.env['REDIS_PASSWORD'];
    delete process.env['REDIS_TLS'];
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('parses rediss:// REDIS_URL with TLS and credentials', () => {
    process.env['REDIS_URL'] =
      'rediss://default:secret%2Bpass@new-polliwog-193084.upstash.io:6379';

    expect(
      getRedisConnectionOptions({ lazyConnect: true, maxRetriesPerRequest: 3 }),
    ).toEqual({
      host: 'new-polliwog-193084.upstash.io',
      port: 6379,
      username: 'default',
      password: 'secret+pass',
      tls: {},
      lazyConnect: true,
      maxRetriesPerRequest: 3,
    });
  });

  it('falls back to REDIS_HOST, REDIS_PORT, and REDIS_PASSWORD when REDIS_URL is unset', () => {
    process.env['REDIS_HOST'] = '127.0.0.1';
    process.env['REDIS_PORT'] = '6380';
    process.env['REDIS_PASSWORD'] = 'localpass';

    expect(getRedisConnectionOptions()).toEqual({
      host: '127.0.0.1',
      port: 6380,
      password: 'localpass',
    });
  });
});
