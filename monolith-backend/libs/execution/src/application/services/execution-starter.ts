import { Inject, Injectable, Optional } from '@nestjs/common';
import { IdempotencyConflictError } from '../errors/execution.errors';
import { QUOTA_RESERVATION_PORT } from '@app/subscription';
import type { QuotaReservationPort } from '@app/subscription';
import { ExecutionQueuePort } from '../ports/execution-queue.port';
import { ExecutionRepository } from '../../domain/repositories/execution.repository';
import {
  ExecutionStatus,
  TriggerType,
} from '../../domain/constants/execution.constants';
import {
  ExecutionStartRecord,
  WorkflowVersionForExecution,
} from '../../domain/models/execution.types';
import { Item } from '../../domain/models/item';
import {
  ExecutionEventPublisher,
  publishExecutionEventSafely,
} from '../ports/execution-event-publisher.port';

export interface StartQueuedExecutionInput {
  version: WorkflowVersionForExecution;
  triggerType: TriggerType;
  triggeredById: string | null;
  triggerItems: Item[];
  idempotencyKey?: string;
}

export interface QueuedExecutionAcceptance {
  id: string;
  workflowId: string;
  workflowVersionId: string;
  triggerType: TriggerType;
  status: ExecutionStatus;
  queuedAt: Date;
  startedAt: Date | null;
}

@Injectable()
export class ExecutionStarter {
  constructor(
    private readonly repository: ExecutionRepository,
    @Inject(ExecutionQueuePort) private readonly queue: ExecutionQueuePort,
    private readonly eventPublisher?: ExecutionEventPublisher,
    @Optional()
    @Inject(QUOTA_RESERVATION_PORT)
    private readonly quotaReservation?: QuotaReservationPort,
  ) {}

  async start(
    input: StartQueuedExecutionInput,
  ): Promise<QueuedExecutionAcceptance> {
    const existing = await this.findExisting(input);
    if (existing) return this.acceptExisting(existing, input.version.id);

    await this.reserveQuota(input);

    const queuedAt = new Date();
    const executionId = await this.createQueuedExecution(input, queuedAt);

    await this.publishQueuedEvent(input, executionId, queuedAt);
    await this.enqueueOrFail(input, executionId, queuedAt);

    return this.buildAcceptance(input, executionId, queuedAt);
  }

  private async reserveQuota(input: StartQueuedExecutionInput): Promise<void> {
    if (!this.quotaReservation) return;

    const trigger =
      input.triggerType === TriggerType.MANUAL
        ? 'MANUAL'
        : input.triggerType === TriggerType.WEBHOOK
          ? 'WEBHOOK'
          : 'SCHEDULE';
    await this.quotaReservation.reserveExecutionQuota(
      input.version.workflowOwnerId,
      trigger,
    );
  }

  private async createQueuedExecution(
    input: StartQueuedExecutionInput,
    queuedAt: Date,
  ): Promise<string> {
    try {
      return await this.repository.createExecution({
        workflowId: input.version.workflowId,
        workflowVersionId: input.version.id,
        triggerType: input.triggerType,
        triggeredById: input.triggeredById,
        idempotencyKey: input.idempotencyKey,
        status: ExecutionStatus.QUEUED,
        queuedAt,
        startedAt: null,
        context: { triggerItems: input.triggerItems },
      });
    } catch (error) {
      const concurrent = await this.findExisting(input);
      if (concurrent)
        return this.acceptExisting(concurrent, input.version.id).id;
      throw error;
    }
  }

  private async publishQueuedEvent(
    input: StartQueuedExecutionInput,
    executionId: string,
    queuedAt: Date,
  ): Promise<void> {
    await publishExecutionEventSafely(this.eventPublisher, {
      event: 'execution.queued',
      executionId,
      workflowId: input.version.workflowId,
      workflowVersionId: input.version.id,
      status: ExecutionStatus.QUEUED,
      startedAt: null,
      finishedAt: null,
      ts: queuedAt.toISOString(),
    });
  }

  private async enqueueOrFail(
    input: StartQueuedExecutionInput,
    executionId: string,
    queuedAt: Date,
  ): Promise<void> {
    try {
      await this.queue.enqueue({
        executionId,
        workflowVersionId: input.version.id,
        triggerItems: input.triggerItems,
        queuedAt: queuedAt.toISOString(),
      });
    } catch (error) {
      await this.markQueueFailure(input, executionId);
      throw error;
    }
  }

  private async markQueueFailure(
    input: StartQueuedExecutionInput,
    executionId: string,
  ): Promise<void> {
    const finishedAt = new Date();
    await this.repository.failUnfinishedExecution(executionId, finishedAt);
    await publishExecutionEventSafely(this.eventPublisher, {
      event: 'execution.failed',
      executionId,
      workflowId: input.version.workflowId,
      workflowVersionId: input.version.id,
      status: ExecutionStatus.FAILED,
      finishedAt: finishedAt.toISOString(),
      ts: finishedAt.toISOString(),
    });
  }

  private buildAcceptance(
    input: StartQueuedExecutionInput,
    executionId: string,
    queuedAt: Date,
  ): QueuedExecutionAcceptance {
    return {
      id: executionId,
      workflowId: input.version.workflowId,
      workflowVersionId: input.version.id,
      triggerType: input.triggerType,
      status: ExecutionStatus.QUEUED,
      queuedAt,
      startedAt: null,
    };
  }

  private findExisting(input: StartQueuedExecutionInput) {
    if (!input.idempotencyKey || !input.triggeredById) {
      return Promise.resolve(null);
    }
    return this.repository.findExecutionByIdempotencyKey(
      input.triggeredById,
      input.idempotencyKey,
    );
  }

  private acceptExisting(
    existing: ExecutionStartRecord,
    workflowVersionId: string,
  ): QueuedExecutionAcceptance {
    if (existing.workflowVersionId !== workflowVersionId) {
      throw new IdempotencyConflictError();
    }
    return existing;
  }
}
