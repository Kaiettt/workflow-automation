import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { RedisReadinessPort } from '../../application/ports/redis-readiness.port';
import { EXECUTION_QUEUE } from './execution-queue.module';

@Injectable()
export class BullMqRedisReadiness extends RedisReadinessPort {
  constructor(@InjectQueue(EXECUTION_QUEUE) private readonly queue: Queue) {
    super();
  }

  async ping(): Promise<void> {
    await this.queue.getJobCounts();
  }
}
