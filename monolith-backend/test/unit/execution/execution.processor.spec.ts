import { ExecutionQueuePort } from '@app/execution/application/ports/execution-queue.port';
import { WaitStore } from '@app/execution/application/ports/wait-store';
import { ExecutionStatus } from '@app/execution/domain/constants/execution.constants';
import { ExecutionRepository } from '@app/execution/domain/repositories/execution.repository';
import { WorkflowEngine } from '@app/execution/application/services/workflow-engine';
import { ExecutionProcessor } from '@app/execution/infrastructure/queue/execution.processor';
import type { Job } from 'bullmq';

describe('ExecutionProcessor wait handling', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('schedules wait recovery every 60 seconds', async () => {
    jest.useFakeTimers();
    const repository = {
      failStaleExecutions: jest.fn().mockResolvedValue(0),
    } as unknown as ExecutionRepository;
    const waits = {
      due: jest.fn().mockResolvedValue([]),
    } as unknown as WaitStore;
    const queue = {
      enqueue: jest.fn().mockResolvedValue(undefined),
    } as unknown as ExecutionQueuePort;
    const processor = new ExecutionProcessor(
      repository,
      {} as WorkflowEngine,
      undefined,
      waits,
      queue,
    );
    Object.defineProperty(processor, 'worker', {
      value: { concurrency: 0 },
    });

    await processor.onApplicationBootstrap();

    expect(waits.due).toHaveBeenCalledTimes(1);
    expect(jest.getTimerCount()).toBe(1);
    jest.advanceTimersByTime(59_999);
    expect(waits.due).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(1);
    await Promise.resolve();
    expect(waits.due).toHaveBeenCalledTimes(2);
    processor.onModuleDestroy();
  });

  it('renews a resumed wait with one non-overlapping timer and clears it on completion', async () => {
    jest.useFakeTimers();
    const startedAt = new Date();
    const version = {
      id: 'version-1',
      workflowId: 'workflow-1',
    };
    const claim = {
      snapshot: { nodeId: 'wait', next: 1, runs: [], groups: [] },
      versionId: version.id,
      startedAt,
    };
    let releaseHeartbeat: (() => void) | undefined;
    const heartbeat = jest.fn(
      () =>
        new Promise<void>((resolve) => {
          releaseHeartbeat = resolve;
        }),
    );
    const waits = {
      claim: jest.fn().mockResolvedValue(claim),
      heartbeat,
      failClaim: jest.fn(),
    } as unknown as WaitStore;
    const repository = {
      findVersion: jest.fn().mockResolvedValue(version),
    } as unknown as ExecutionRepository;
    let finishExecution: ((status: ExecutionStatus) => void) | undefined;
    let markStarted: (() => void) | undefined;
    const started = new Promise<void>((resolve) => {
      markStarted = resolve;
    });
    const result = new Promise<ExecutionStatus>((resolve) => {
      finishExecution = resolve;
    });
    const engine = {
      run: jest.fn(() => {
        markStarted?.();
        return result;
      }),
    } as unknown as WorkflowEngine;
    const processor = new ExecutionProcessor(
      repository,
      engine,
      undefined,
      waits,
    );
    const job = {
      data: {
        executionId: 'execution-1',
        workflowVersionId: version.id,
        waitToken: 'wait-token',
        triggerItems: [],
        queuedAt: startedAt.toISOString(),
      },
    } as Job;
    const processing = processor.process(job);

    await started;
    expect(jest.getTimerCount()).toBe(1);
    await jest.advanceTimersByTimeAsync(30_000);
    expect(heartbeat).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(30_000);
    expect(heartbeat).toHaveBeenCalledTimes(1);

    releaseHeartbeat?.();
    await Promise.resolve();
    await jest.advanceTimersByTimeAsync(30_000);
    expect(heartbeat).toHaveBeenCalledTimes(2);

    releaseHeartbeat?.();
    finishExecution?.(ExecutionStatus.SUCCESS);
    await expect(processing).resolves.toBe(ExecutionStatus.SUCCESS);
    expect(jest.getTimerCount()).toBe(0);
  });
});
