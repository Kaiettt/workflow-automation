import { Injectable } from '@nestjs/common';
import { BullModule, InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { getRedisConnectionOptions } from '@app/shared/utils/redis-config';
import {
  ExecutionQueuePort,
  QueuedExecutionJob,
} from '../../application/ports/execution-queue.port';

export const EXECUTION_QUEUE = 'executions';

// Connection is read at startup (after .env is loaded), not at import time.
export const executionQueueImports = [
  BullModule.forRootAsync({
    useFactory: () => ({
      // Separate key space per environment, e.g. so e2e runs are not picked
      // up by a dev server sharing the same Redis.
      prefix: process.env['BULLMQ_PREFIX'] || 'bull',
      connection: getRedisConnectionOptions(),
    }),
  }),
  BullModule.registerQueue({
    name: EXECUTION_QUEUE,
    defaultJobOptions: {
      // A failed run is never replayed automatically: nodes may already have
      // sent emails or messages.
      attempts: 1,
      removeOnComplete: 1000,
      removeOnFail: 1000,
    },
  }),
];

@Injectable()
export class BullMqExecutionQueue implements ExecutionQueuePort {
  constructor(@InjectQueue(EXECUTION_QUEUE) private readonly queue: Queue) {}

  async enqueue(job: QueuedExecutionJob): Promise<void> {
    if (job.waitToken && job.wakeAt) {
      await this.queue.add('resume', job, {
        jobId: 'resume-' + job.executionId + '-' + job.waitToken,
        delay: Math.max(0, Date.parse(job.wakeAt) - Date.now()),
        removeOnComplete: true,
        removeOnFail: true,
      });
      return;
    }
    await this.queue.add('run', job, { jobId: job.executionId });
  }
}
