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
    await this.removeWorkflowSchedules(workflowId);

    for (const node of nodes) {
      const schedule = this.parseSchedule(node);
      await this.upsertNodeSchedule(workflowId, versionId, node, schedule);
    }
  }

  async removeWorkflowSchedules(workflowId: string): Promise<void> {
    const prefix = this.workflowSchedulerPrefix(workflowId);
    const schedulers = await this.queue.getJobSchedulers(0, -1);

    for (const scheduler of schedulers) {
      if (scheduler.key.startsWith(prefix)) {
        await this.queue.removeJobScheduler(scheduler.key);
      }
    }
  }

  private parseSchedule(node: ScheduleNodeSpec): {
    mode: ScheduleMode;
    timezone: string;
    repeatOptions: { every: number } | { pattern: string; tz: string };
  } {
    const parsed = parseScheduleConfig(node.config);
    if (!parsed.ok) {
      throw new Error(parsed.errors.map((error) => error.message).join('; '));
    }

    const schedule = parsed.value;
    return {
      mode: schedule.mode,
      timezone: schedule.timezone,
      repeatOptions:
        schedule.mode === 'interval'
          ? { every: schedule.everyMs ?? 0 }
          : { pattern: schedule.cronExpression ?? '', tz: schedule.timezone },
    };
  }

  private async upsertNodeSchedule(
    workflowId: string,
    versionId: string,
    node: ScheduleNodeSpec,
    schedule: {
      mode: ScheduleMode;
      timezone: string;
      repeatOptions: { every: number } | { pattern: string; tz: string };
    },
  ): Promise<void> {
    const key = schedulerKey(workflowId, node.id);
    const job = await this.queue.upsertJobScheduler(
      key,
      schedule.repeatOptions,
      {
        name: 'tick',
        data: {
          workflowId,
          versionId,
          nodeId: node.id,
          mode: schedule.mode,
          timezone: schedule.timezone,
        },
      },
    );

    const nextRunAt = job?.timestamp
      ? new Date(job.timestamp + (job.delay ?? 0)).toISOString()
      : 'unknown';
    this.logger.log(
      `Registered scheduler ${key} (${JSON.stringify(schedule.repeatOptions)}, nextRunAt=${nextRunAt})`,
    );
  }

  private workflowSchedulerPrefix(workflowId: string): string {
    return `schedule:${workflowId}:`;
  }
}
