import { createHash } from 'crypto';
import { Logger } from '@nestjs/common';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { PrismaService } from '@app/database';
import { TriggerType } from '../../domain/constants/execution.constants';
import { ExecutionRepository } from '../../domain/repositories/execution.repository';
import { WorkflowVersionForExecution } from '../../domain/models/execution.types';
import { ExecutionStarter } from '../../application/services/execution-starter';
import { ScheduleRegistrar } from '../../application/ports/schedule-registrar.port';
import { SCHEDULE_QUEUE, ScheduledTickJob } from './schedule-queue.module';

@Processor(SCHEDULE_QUEUE, { drainDelay: 30 })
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
    const { workflowId, nodeId } = job.data;
    this.logger.log(
      `Processing schedule tick for workflow ${workflowId} node ${nodeId}`,
    );

    const workflow = await this.findRunnableWorkflow(workflowId);
    if (!workflow) return;

    const currentVersionId = workflow.currentVersionId;
    if (!currentVersionId) {
      this.logger.warn(`Workflow ${workflowId} has no active version`);
      return;
    }
    const version = await this.repository.findVersion(currentVersionId);
    if (!version) {
      this.logger.warn(
        `Active version ${currentVersionId} not found for workflow ${workflowId}`,
      );
      return;
    }

    await this.executionStarter.start(this.buildStartInput(job, version));
  }

  private async findRunnableWorkflow(workflowId: string) {
    const workflow = await this.prisma.workflow.findUnique({
      where: { id: workflowId },
      select: { id: true, active: true, currentVersionId: true },
    });

    if (!workflow || !workflow.active || !workflow.currentVersionId) {
      this.logger.log(
        `Skipping schedule tick for inactive or unpublished workflow ${workflowId}`,
      );
      await this.scheduleRegistrar.removeWorkflowSchedules(workflowId);
      return null;
    }
    return workflow;
  }

  private buildStartInput(
    job: Job<ScheduledTickJob>,
    version: WorkflowVersionForExecution,
  ) {
    const { workflowId, nodeId, mode, timezone } = job.data;
    const scheduledAt = new Date(job.timestamp || Date.now()).toISOString();

    return {
      version,
      triggerType: TriggerType.SCHEDULE,
      triggeredById: null,
      triggerItems: [
        {
          json: {
            timestamp: new Date().toISOString(),
            scheduledAt,
            timezone,
            mode,
          },
        },
      ],
      idempotencyKey: this.buildIdempotencyKey(
        workflowId,
        version.id,
        nodeId,
        scheduledAt,
      ),
    };
  }

  private buildIdempotencyKey(
    workflowId: string,
    versionId: string,
    nodeId: string,
    scheduledAt: string,
  ): string {
    const digest = createHash('sha256')
      .update(`${workflowId}:${versionId}:${nodeId}:${scheduledAt}`)
      .digest('hex');
    return `schedule:${digest}`;
  }
}
