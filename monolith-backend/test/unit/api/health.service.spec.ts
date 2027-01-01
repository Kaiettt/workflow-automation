import { PrismaService } from '@app/database';
import { RedisReadinessPort } from '@app/execution';
import { HealthService } from '../../../apps/api/src/health.service';

describe('HealthService', () => {
  let service: HealthService;
  let queryRaw: jest.Mock;
  let ping: jest.Mock;

  beforeEach(() => {
    queryRaw = jest.fn().mockResolvedValue([{ '?column?': 1 }]);
    ping = jest.fn().mockResolvedValue(undefined);
    service = new HealthService(
      { $queryRaw: queryRaw } as unknown as PrismaService,
      { ping } as unknown as RedisReadinessPort,
    );
  });

  it('reports healthy when PostgreSQL and Redis are reachable', async () => {
    await expect(service.check()).resolves.toEqual({
      status: 'ok',
      checks: { database: 'ok', redis: 'ok' },
    });
    expect(queryRaw).toHaveBeenCalledTimes(1);
    expect(ping).toHaveBeenCalledTimes(1);
  });

  it('reports liveness without checking dependencies', () => {
    expect(service.live()).toEqual({ status: 'ok' });
    expect(queryRaw).not.toHaveBeenCalled();
    expect(ping).not.toHaveBeenCalled();
  });

  it('caches Redis readiness for repeated health checks', async () => {
    await service.check();
    await service.check();

    expect(ping).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['PostgreSQL', () => queryRaw.mockRejectedValueOnce(new Error('offline'))],
    ['Redis', () => ping.mockRejectedValueOnce(new Error('offline'))],
  ])('returns 503 when %s is unavailable', async (_dependency, fail) => {
    fail();

    await expect(service.check()).rejects.toMatchObject({
      status: 503,
      response: {
        status: 'error',
      },
    });
  });
});
