import { WaitStore } from '../../application/ports/wait-store';
import { ExecutionQueuePort } from '../../application/ports/execution-queue.port';
import {
  Inject,
  Logger,
  OnApplicationBootstrap,
  Optional,
  OnModuleDestroy,
} from '@nestjs/common';
import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { ExecutionRepository } from '../../domain/repositories/execution.repository';
import { ExecutionStatus } from '../../domain/constants/execution.constants';
import { WorkflowVersionForExecution } from '../../domain/models/execution.types';
import { QueuedExecutionJob } from '../../application/ports/execution-queue.port';
import { WorkflowEngine } from '../../application/services/workflow-engine';
import {
  ExecutionEventPublisher,
  publishExecutionEventSafely,
} from '../../application/ports/execution-event-publisher.port';
import { EXECUTION_QUEUE } from './execution-queue.module';

const DEFAULT_CONCURRENCY = 5;
const DEFAULT_STALE_MINUTES = 15;
const WAIT_RECOVERY_INTERVAL_MS = 60_000;
const WAIT_LEASE_HEARTBEAT_INTERVAL_MS = 30_000;

// A run is never replayed: nodes may already have sent emails or messages.
// maxStalledCount 0 makes BullMQ fail a job whose worker died (instead of
// running it again); the `failed` event then marks its execution FAILED.
@Processor(EXECUTION_QUEUE, {
  maxStalledCount: 0,
  drainDelay: 30,
})
export class ExecutionProcessor
  extends WorkerHost
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(ExecutionProcessor.name);

  constructor(
    private readonly repository: ExecutionRepository,
    @Inject(WorkflowEngine) private readonly engine: WorkflowEngine,
    private readonly eventPublisher?: ExecutionEventPublisher,
    @Optional() private readonly waits?: WaitStore,
    @Optional() private readonly queue?: ExecutionQueuePort,
  ) {
    super();
  }

  private timer?: ReturnType<typeof setInterval>;
  private scanning = false;
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }
  async recoverWaits() {
    if (!this.waits || !this.queue || this.scanning) return;
    this.scanning = true;
    try {
      for (const job of await this.waits.due()) await this.queue.enqueue(job);
    } catch {
      this.logger.warn('Chưa thể khôi phục các lượt chờ. Sẽ thử lại.');
    } finally {
      this.scanning = false;
    }
  }
  private async resume(id: string, token: string) {
    const waits = this.waits;
    if (!waits) throw new Error('Chưa cấu hình lưu trạng thái chờ.');
    const claim = await waits.claim(id, token);
    if (!claim)
      return (
        (await this.repository.findExecutionResult(id))?.status ??
        ExecutionStatus.FAILED
      );
    let renewalInProgress = false;
    const renewal = setInterval(() => {
      if (renewalInProgress) return;
      renewalInProgress = true;
      void waits
        .heartbeat(id, token)
        .catch(() => this.logger.warn('Không gia hạn được lượt đang chạy.'))
        .finally(() => {
          renewalInProgress = false;
        });
    }, WAIT_LEASE_HEARTBEAT_INTERVAL_MS);
    try {
      const version = await this.repository.findVersion(claim.versionId);
      if (!version) throw new Error('Không tìm thấy phiên bản đã chạy.');
      await publishExecutionEventSafely(this.eventPublisher, {
        event: 'execution.started',
        executionId: id,
        status: ExecutionStatus.RUNNING,
        workflowId: version.workflowId,
        workflowVersionId: version.id,
        startedAt: claim.startedAt.toISOString(),
        ts: new Date().toISOString(),
      });
      return await this.engine.run(
        id,
        version,
        [],
        claim.startedAt,
        claim.snapshot,
      );
    } catch {
      await waits.failClaim(id, token);
      return ExecutionStatus.FAILED;
    } finally {
      clearInterval(renewal);
    }
  }
  async onApplicationBootstrap(): Promise<void> {
    this.worker.concurrency = positiveInt(
      process.env['EXECUTION_CONCURRENCY'],
      DEFAULT_CONCURRENCY,
    );

    if (this.waits && this.queue) {
      void this.recoverWaits();
      this.timer = setInterval(
        () => void this.recoverWaits(),
        WAIT_RECOVERY_INTERVAL_MS,
      );
      this.timer.unref();
    }
    // Manual runs left RUNNING by a process that died will never finish.
    const staleMinutes = positiveInt(
      process.env['EXECUTION_STALE_MINUTES'],
      DEFAULT_STALE_MINUTES,
    );
    const failed = await this.repository.failStaleExecutions(
      new Date(Date.now() - staleMinutes * 60_000),
    );
    if (failed > 0) {
      this.logger.warn(`Marked ${failed} stale RUNNING execution(s) FAILED`);
    }
  }

  async process(job: Job<QueuedExecutionJob>): Promise<ExecutionStatus> {
    const { executionId, workflowVersionId, triggerItems } = job.data;
    if (job.data.waitToken) {
      return this.resume(executionId, job.data.waitToken);
    }

    const startedAt = new Date();
    if (!(await this.claimQueuedExecution(executionId, startedAt))) {
      return this.handleExecutionNotClaimed(executionId, startedAt);
    }

    const version = await this.repository.findVersion(workflowVersionId);
    if (!version) {
      await this.markMissingVersionFailed(executionId, startedAt);
      return ExecutionStatus.FAILED;
    }

    return this.runQueuedExecution(
      executionId,
      version,
      triggerItems,
      startedAt,
    );
  }

  private async claimQueuedExecution(
    executionId: string,
    startedAt: Date,
  ): Promise<boolean> {
    return this.repository.claimQueuedExecution(executionId, startedAt);
  }

  private async handleExecutionNotClaimed(
    executionId: string,
    startedAt: Date,
  ): Promise<ExecutionStatus> {
    const current = await this.repository.findExecutionResult(executionId);
    if (current?.status === ExecutionStatus.CANCELLED) {
      await publishExecutionEventSafely(this.eventPublisher, {
        event: 'execution.cancelled',
        executionId,
        status: ExecutionStatus.CANCELLED,
        finishedAt: startedAt.toISOString(),
        ts: startedAt.toISOString(),
      });
      return ExecutionStatus.CANCELLED;
    }

    this.logger.warn(`Execution ${executionId} is not queued any more`);
    return ExecutionStatus.FAILED;
  }

  private async markMissingVersionFailed(
    executionId: string,
    startedAt: Date,
  ): Promise<void> {
    await this.repository.finishExecution(
      executionId,
      ExecutionStatus.FAILED,
      new Date(),
      Date.now() - startedAt.getTime(),
    );
  }

  private async runQueuedExecution(
    executionId: string,
    version: WorkflowVersionForExecution,
    triggerItems: Job<QueuedExecutionJob>['data']['triggerItems'],
    startedAt: Date,
  ): Promise<ExecutionStatus> {
    await publishExecutionEventSafely(this.eventPublisher, {
      event: 'execution.started',
      executionId,
      workflowId: version.workflowId,
      workflowVersionId: version.id,
      status: ExecutionStatus.RUNNING,
      startedAt: startedAt.toISOString(),
      ts: startedAt.toISOString(),
    });

    try {
      return await this.engine.run(
        executionId,
        version,
        triggerItems,
        startedAt,
      );
    } catch (error) {
      this.logger.error(
        `Execution ${executionId} crashed: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return ExecutionStatus.FAILED;
    }
  }

  // Also fires for a job whose worker died (stalled), which never reached
  // process() again.
  @OnWorkerEvent('failed')
  async onFailed(job: Job<QueuedExecutionJob> | undefined): Promise<void> {
    const executionId = job?.data?.executionId;
    if (!executionId) return;
    try {
      if (job?.data.waitToken) return;
      await this.repository.failUnfinishedExecution(executionId, new Date());
    } catch (error) {
      this.logger.error(
        `Could not mark execution ${executionId} FAILED: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }
}

function positiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}
