import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { RedisReadinessPort } from '../../application/ports/redis-readiness.port';
import { EXECUTION_QUEUE } from './execution-queue.module';

interface PingableRedisClient {
  ping(): unknown;
}

function isPingableRedisClient(client: unknown): client is PingableRedisClient {
  return (
    typeof client === 'object' &&
    client !== null &&
    'ping' in client &&
    typeof client.ping === 'function'
  );
}

@Injectable()
export class BullMqRedisReadiness extends RedisReadinessPort {
  constructor(@InjectQueue(EXECUTION_QUEUE) private readonly queue: Queue) {
    super();
  }

  async ping(): Promise<void> {
    const client: unknown = await this.queue.client;
    if (!isPingableRedisClient(client)) {
      throw new Error('BullMQ Redis client does not support PING.');
    }
    await client.ping();
  }
}
