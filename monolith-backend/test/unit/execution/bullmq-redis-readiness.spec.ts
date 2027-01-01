import { Queue } from 'bullmq';
import { BullMqRedisReadiness } from '../../../libs/execution/src/infrastructure/queue/bullmq-redis-readiness';

describe('BullMqRedisReadiness', () => {
  it('checks Redis through the execution queue connection', async () => {
    const ping = jest.fn().mockResolvedValue('PONG');
    const readiness = new BullMqRedisReadiness({
      client: Promise.resolve({ ping }),
    } as unknown as Queue);

    await expect(readiness.ping()).resolves.toBeUndefined();
    expect(ping).toHaveBeenCalledTimes(1);
  });

  it('propagates Redis connection failures', async () => {
    const ping = jest.fn().mockRejectedValue(new Error('offline'));
    const readiness = new BullMqRedisReadiness({
      client: Promise.resolve({ ping }),
    } as unknown as Queue);

    await expect(readiness.ping()).rejects.toThrow('offline');
  });
});
