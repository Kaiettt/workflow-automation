import { Injectable, Logger } from '@nestjs/common';
import { BullModule, InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import {
  parseScheduleConfig,
  ScheduleMode,
} from '@app/shared/utils/schedule-config';
import {
  ScheduleNodeSpec,
  ScheduleRegistrar,
} from '../../application/ports/schedule-registrar.port';

export const SCHEDULE_QUEUE = 'schedules';

export interface ScheduledTickJob {
  workflowId: string;
  versionId: string;
  nodeId: string;
  mode: ScheduleMode;
  timezone: string;
}

export const scheduleQueueImports = [
  BullModule.registerQueue({
    name: SCHEDULE_QUEUE,
    defaultJobOptions: {
      attempts: 1,
      removeOnComplete: 500,
      removeOnFail: 500,
    },
  }),
];

function schedulerKey(workflowId: string, nodeId: string): string {
  return `schedule:${workflowId}:${nodeId}`;
}

@Injectable()
export class BullMqScheduleRegistrar implements ScheduleRegistrar {
  private readonly logger = new Logger(BullMqScheduleRegistrar.name);

  constructor(
    @InjectQueue(SCHEDULE_QUEUE)
    private readonly queue: Queue<ScheduledTickJob>,
  ) {}

  async syncWorkflowSchedules(
    workflowId: string,
    versionId: string,
    nodes: ScheduleNodeSpec[],
  ): Promise<void> {
    const prefix = `schedule:${workflowId}:`;

    // Remove all existing schedulers for this workflow first so switching a
    // node between interval (`every`) and cron (`pattern`) starts cleanly.
    const existing = await this.queue.getJobSchedulers(0, -1);
    for (const item of existing) {
      if (item.key.startsWith(prefix)) {
        await this.queue.removeJobScheduler(item.key);
      }
    }

    for (const node of nodes) {
      const parsed = parseScheduleConfig(node.config);
      if (!parsed.ok) {
        throw new Error(parsed.errors.map((e) => e.message).join('; '));
      }

      const repeatOpts =
        parsed.value.mode === 'interval'
          ? { every: parsed.value.everyMs }
          : {
              pattern: parsed.value.cronExpression,
              tz: parsed.value.timezone,
            };

      const job = await this.queue.upsertJobScheduler(
        schedulerKey(workflowId, node.id),
        repeatOpts,
        {
          name: 'tick',
          data: {
            workflowId,
            versionId,
            nodeId: node.id,
            mode: parsed.value.mode,
            timezone: parsed.value.timezone,
          },
        },
      );
      const nextAt = job?.timestamp
        ? new Date(job.timestamp + (job.delay ?? 0)).toISOString()
        : 'unknown';
      this.logger.log(
        `Registered scheduler ${schedulerKey(workflowId, node.id)} (${JSON.stringify(repeatOpts)}, nextRunAt=${nextAt})`,
      );
    }
  }

  async removeWorkflowSchedules(workflowId: string): Promise<void> {
    const prefix = `schedule:${workflowId}:`;
    const existing = await this.queue.getJobSchedulers(0, -1);
    for (const item of existing) {
      if (item.key.startsWith(prefix)) {
        await this.queue.removeJobScheduler(item.key);
      }
    }
  }
}
