import { Queue } from 'bullmq';
import { BullMqRedisReadiness } from '../../../libs/execution/src/infrastructure/queue/bullmq-redis-readiness';

describe('BullMqRedisReadiness', () => {
  it('checks Redis through the execution queue connection', async () => {
    const getJobCounts = jest.fn().mockResolvedValue({ waiting: 0 });
    const readiness = new BullMqRedisReadiness({
      getJobCounts,
    } as unknown as Queue);

    await expect(readiness.ping()).resolves.toBeUndefined();
    expect(getJobCounts).toHaveBeenCalledTimes(1);
  });

  it('propagates Redis connection failures', async () => {
    const getJobCounts = jest.fn().mockRejectedValue(new Error('offline'));
    const readiness = new BullMqRedisReadiness({
      getJobCounts,
    } as unknown as Queue);

    await expect(readiness.ping()).rejects.toThrow('offline');
  });
});
