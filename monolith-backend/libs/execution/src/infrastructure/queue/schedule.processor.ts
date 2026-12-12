import { createHash } from 'crypto';
import { Logger } from '@nestjs/common';
import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { PrismaService } from '@app/database';
import { TriggerType } from '../../domain/constants/execution.constants';
import { ExecutionRepository } from '../../domain/repositories/execution.repository';
import { ExecutionStarter } from '../../application/services/execution-starter';
import { ScheduleRegistrar } from '../../application/ports/schedule-registrar.port';
import { SCHEDULE_QUEUE, ScheduledTickJob } from './schedule-queue.module';

@Processor(SCHEDULE_QUEUE)
export class ScheduleProcessor extends WorkerHost {
  private readonly logger = new Logger(ScheduleProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: ExecutionRepository,
    private readonly executionStarter: ExecutionStarter,
    private readonly scheduleRegistrar: ScheduleRegistrar,
  ) {
    super();
  }

  async process(job: Job<ScheduledTickJob>): Promise<void> {
    const { workflowId, nodeId, mode, timezone } = job.data;
    this.logger.log(
      `Processing schedule tick for workflow ${workflowId} node ${nodeId}`,
    );

    const workflow = await this.prisma.workflow.findUnique({
      where: { id: workflowId },
      select: { id: true, active: true, currentVersionId: true },
    });

    if (!workflow || !workflow.active || !workflow.currentVersionId) {
      this.logger.log(
        `Skipping schedule tick for inactive or unpublished workflow ${workflowId}`,
      );
      await this.scheduleRegistrar.removeWorkflowSchedules(workflowId);
      return;
    }

    const version = await this.repository.findVersion(
      workflow.currentVersionId,
    );
    if (!version) {
      this.logger.warn(
        `Active version ${workflow.currentVersionId} not found for workflow ${workflowId}`,
      );
      return;
    }

    const scheduledAtIso = new Date(job.timestamp || Date.now()).toISOString();
    const nowIso = new Date().toISOString();
    const digest = createHash('sha256')
      .update(`${workflowId}:${version.id}:${nodeId}:${scheduledAtIso}`)
      .digest('hex');
    const idempotencyKey = `schedule:${digest}`;

    await this.executionStarter.start({
      version,
      triggerType: TriggerType.SCHEDULE,
      triggeredById: null,
      triggerItems: [
        {
          json: {
            timestamp: nowIso,
            scheduledAt: scheduledAtIso,
            timezone,
            mode,
          },
        },
      ],
      idempotencyKey,
    });
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job<ScheduledTickJob> | undefined, error: Error): void {
    this.logger.error(
      `Schedule tick failed for workflow ${job?.data?.workflowId ?? 'unknown'}: ${error.message}`,
      error.stack,
    );
  }
}
