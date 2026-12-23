import { WAIT_KEY, wakeTime } from '@app/shared/utils/wait-config';
import { WaitStore, WaitSnapshot } from '../ports/wait-store';
import { ExecutionQueuePort } from '../ports/execution-queue.port';
import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { NotificationType } from '@app/notifications/domain/notification.types';
import { NotificationWriter } from '@app/notifications/application/ports/notification-writer.port';
import { ExecutionRepository } from '../../domain/repositories/execution.repository';
import { WorkflowVersionForExecution } from '../../domain/models/execution.types';
import {
  ExecutionStatus,
  TriggerType,
} from '../../domain/constants/execution.constants';
import {
  buildGraphPlan,
  edgeOutput,
  GraphPlan,
  MAIN_OUTPUT,
  WorkflowDefinition,
  WorkflowNode,
} from '../../domain/entities/workflow-execution.entity';
import { resolveOutputs } from '@app/shared/utils/node-outputs';
import { INodeExecutor } from '../../domain/entities/node-executor';
import {
  buildNodeNameIndex,
  ItemSource,
  NodeRun,
} from '../../domain/entities/run-state';
import { Item } from '../../domain/models/item';
import { NodeCatalogPort } from '../ports/node-catalog.port';
import {
  ExecutionEventPublisher,
  publishExecutionEventSafely,
} from '../ports/execution-event-publisher.port';
import { NodeRunner, NodeRunResult } from './node-runner';
import { NodeExecutionObserver } from './node-execution-observer';

export interface StartRunInput {
  version: WorkflowVersionForExecution;
  triggerType: TriggerType;
  triggeredById: string | null;
  // Input of the first node: [] for a manual run, the payload for a webhook.
  triggerItems: Item[];
}

// Runs a published version node by node. Shared by the manual (synchronous)
// path and the queue processor (webhook).
@Injectable()
export class WorkflowEngine {
  private readonly logger = new Logger(WorkflowEngine.name);
  constructor(
    private readonly repository: ExecutionRepository,
    private readonly catalog: NodeCatalogPort,
    private readonly runner: NodeRunner,
    private readonly observer: NodeExecutionObserver,
    @Optional() private readonly eventPublisher?: ExecutionEventPublisher,
    @Optional()
    @Inject(NotificationWriter)
    private readonly notifications?: NotificationWriter,
    @Optional() private readonly waits?: WaitStore,
    @Optional() private readonly queue?: ExecutionQueuePort,
  ) {}

  static create(
    repository: ExecutionRepository,
    executors: INodeExecutor[],
    catalog: NodeCatalogPort = {
      getConfigSchemas: () => Promise.resolve(new Map()),
    },
    eventPublisher?: ExecutionEventPublisher,
    notifications?: NotificationWriter,
    waits?: WaitStore,
    queue?: ExecutionQueuePort,
  ): WorkflowEngine {
    const observer = new NodeExecutionObserver(repository, eventPublisher);
    const runner = NodeRunner.create(repository, executors, eventPublisher);
    return new WorkflowEngine(
      repository,
      catalog,
      runner,
      observer,
      eventPublisher,
      notifications,
      waits,
      queue,
    );
  }

  // Throws when the definition cannot be run, before anything is stored.
  plan(definition: unknown): GraphPlan {
    return buildGraphPlan(definition);
  }

  async createExecution(input: StartRunInput, startedAt: Date) {
    return this.repository.createExecution({
      workflowId: input.version.workflowId,
      workflowVersionId: input.version.id,
      triggerType: input.triggerType,
      triggeredById: input.triggeredById,
      // A manual run starts at once; a background one waits for the queue.
      status:
        input.triggerType === TriggerType.MANUAL
          ? ExecutionStatus.RUNNING
          : ExecutionStatus.QUEUED,
      queuedAt: startedAt,
      startedAt: input.triggerType === TriggerType.MANUAL ? startedAt : null,
      context:
        input.triggerType === TriggerType.MANUAL
          ? undefined
          : { triggerItems: input.triggerItems },
    });
  }

  async run(
    executionId: string,
    version: WorkflowVersionForExecution,
    triggerItems: Item[],
    startedAt: Date,
    resume?: WaitSnapshot,
    leaseToken?: string,
  ): Promise<ExecutionStatus> {
    let finalStatus = ExecutionStatus.FAILED;
    try {
      finalStatus = await this.runNodes(
        executionId,
        version,
        triggerItems,
        resume,
        leaseToken,
      );
    } finally {
      await this.finishRunIfTerminal(
        executionId,
        version,
        finalStatus,
        startedAt,
      );
    }
    return finalStatus;
  }

  private async finishRunIfTerminal(
    executionId: string,
    version: WorkflowVersionForExecution,
    finalStatus: ExecutionStatus,
    startedAt: Date,
  ): Promise<void> {
    if (finalStatus === ExecutionStatus.WAITING) return;

    const finishedAt = new Date();
    await this.repository.finishExecution(
      executionId,
      finalStatus,
      finishedAt,
      finishedAt.getTime() - startedAt.getTime(),
    );
    await this.publishTerminalEvent(
      executionId,
      version,
      finalStatus,
      finishedAt,
      startedAt,
    );
    await this.createTerminalNotification(executionId, version, finalStatus);
  }

  private async publishTerminalEvent(
    executionId: string,
    version: WorkflowVersionForExecution,
    finalStatus: ExecutionStatus,
    finishedAt: Date,
    startedAt: Date,
  ): Promise<void> {
    await publishExecutionEventSafely(this.eventPublisher, {
      event:
        finalStatus === ExecutionStatus.SUCCESS
          ? 'execution.completed'
          : 'execution.failed',
      executionId,
      workflowId: version.workflowId,
      workflowVersionId: version.id,
      status: finalStatus,
      finishedAt: finishedAt.toISOString(),
      durationMs: finishedAt.getTime() - startedAt.getTime(),
      ts: finishedAt.toISOString(),
    });
  }

  private async createTerminalNotification(
    executionId: string,
    version: WorkflowVersionForExecution,
    finalStatus: ExecutionStatus,
  ): Promise<void> {
    try {
      await this.notifications?.create({
        userId: version.workflowOwnerId,
        idempotencyKey: `execution:${executionId}:terminal`,
        type:
          finalStatus === ExecutionStatus.SUCCESS
            ? NotificationType.WORKFLOW_SUCCEEDED
            : NotificationType.WORKFLOW_FAILED,
        title:
          finalStatus === ExecutionStatus.SUCCESS
            ? 'Workflow completed successfully'
            : 'Workflow execution failed',
        body:
          finalStatus === ExecutionStatus.SUCCESS
            ? 'Your workflow run completed successfully.'
            : 'A workflow run failed. Open the workflow to review its execution.',
        targetId: version.workflowId,
      });
    } catch (error) {
      this.logger.error(
        `Could not create notification for execution ${executionId}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  private async runNodes(
    executionId: string,
    version: WorkflowVersionForExecution,
    triggerItems: Item[],
    resume?: WaitSnapshot,
    leaseToken?: string,
  ): Promise<ExecutionStatus> {
    const { order, incoming } = this.plan(version.definition);
    const definition = version.definition as WorkflowDefinition;
    const nodes = new Map(definition.nodes.map((node) => [node.id, node]));
    const names = buildNodeNameIndex(definition.nodes);
    const configSchemas = await this.loadConfigSchemas(definition.nodes);

    const runs: NodeRun[] = resume?.runs ?? [];
    const groups = resume?.groups ?? [];
    // Items per output of the nodes that ran; nodes that were skipped are absent.
    const produced = new Map<string, ProducedNodeOutputs>();

    if (resume) {
      this.restoreResumeState(order, resume, runs, groups, produced);
    }
    for (
      let position = resume?.next ?? 0;
      position < order.length;
      position++
    ) {
      const nodeId = order[position];
      const node = nodes.get(nodeId)!;
      const configSchema = configSchemas.get(node.data?.key);
      const edges = incoming.get(nodeId) ?? [];
      const { activated, items, inputSources } = collectNodeInputs(
        edges,
        produced,
        triggerItems,
      );

      if (!activated) {
        await this.observer.notifySkipped({
          executionId,
          workflowId: version.workflowId,
          workflowVersionId: version.id,
          nodeId: node.id,
          nodeKey: node.data?.key ?? 'unknown',
        });
        continue;
      }

      if (leaseToken) await this.waits?.heartbeat(executionId, leaseToken);
      const outputDefs = resolveOutputs(configSchema, extractNodeConfig(node));
      const result = await this.runner.run({
        node,
        workflowId: version.workflowId,
        workflowVersionId: version.id,
        executionId,
        items,
        inputSources: edges.length > 0 ? inputSources : undefined,
        outputKeys: outputDefs.map((def) => def.key),
        runs,
        names,
        configSchema,
        credentialOwnerId: version.workflowOwnerId,
      });

      if (result.status === ExecutionStatus.FAILED) {
        return ExecutionStatus.FAILED;
      }

      this.recordNodeResult(
        node,
        result,
        items,
        edges.length > 0 ? inputSources : undefined,
        produced,
        runs,
        groups,
      );

      const waitStatus = await this.handleWaitNode(
        executionId,
        version,
        node,
        position,
        runs,
        groups,
      );
      if (waitStatus === ExecutionStatus.WAITING) {
        return ExecutionStatus.WAITING;
      }
    }
    return ExecutionStatus.SUCCESS;
  }

  private loadConfigSchemas(
    nodes: WorkflowDefinition['nodes'],
  ): Promise<Map<string, unknown>> {
    // A malformed node without a key must fail on its own (no executor),
    // not break the catalog lookup for the whole run.
    const nodeKeys = nodes
      .map((node) => node.data?.key)
      .filter((key): key is string => typeof key === 'string');
    return this.catalog.getConfigSchemas([...new Set(nodeKeys)]);
  }

  private restoreResumeState(
    order: string[],
    resume: WaitSnapshot,
    runs: NodeRun[],
    groups: Array<Array<[string, number]>>,
    produced: Map<string, ProducedNodeOutputs>,
  ): void {
    if (
      order[resume.next - 1] !== resume.nodeId ||
      groups.length !== runs.length
    ) {
      throw new Error('Trạng thái chờ không khớp phiên bản.');
    }

    runs.forEach((run, index) => {
      let offset = 0;
      const outputs = new Map<string, Item[]>();
      for (const [name, count] of groups[index]) {
        outputs.set(name, run.output.slice(offset, offset + count));
        offset += count;
      }
      if (offset !== run.output.length) {
        throw new Error('Dữ liệu cổng không hợp lệ.');
      }
      produced.set(run.nodeId, {
        outputs,
        offsets: computeOutputOffsets(outputs),
      });
    });
  }

  private recordNodeResult(
    node: WorkflowNode,
    result: NodeRunResult,
    items: Item[],
    inputSources: ItemSource[] | undefined,
    produced: Map<string, ProducedNodeOutputs>,
    runs: NodeRun[],
    groups: Array<[string, number][]>, // Changed line
  ): void {
    produced.set(node.id, {
      outputs: result.outputs,
      offsets: computeOutputOffsets(result.outputs),
    });
    runs.push({
      nodeId: node.id,
      nodeName: typeof node.data.name === 'string' ? node.data.name : node.id,
      input: items,
      inputSources,
      output: result.output,
    });
    groups.push([...result.outputs].map(([name, list]) => [name, list.length]));
  }

  private async handleWaitNode(
    executionId: string,
    version: WorkflowVersionForExecution,
    node: WorkflowNode,
    position: number,
    runs: NodeRun[],
    groups: Array<[string, number][]>, // Changed line
  ): Promise<ExecutionStatus | null> {
    if (node.data.key !== WAIT_KEY) return null;

    const now = Date.now();
    const wakeAt = wakeTime(node.data.config, now);
    if (wakeAt.getTime() <= now) return null;
    if (!this.waits) throw new Error('Chưa cấu hình lưu trạng thái chờ.');

    const job = await this.waits.pause(executionId, version.id, wakeAt, {
      nodeId: node.id,
      next: position + 1,
      runs,
      groups,
    });
    await publishExecutionEventSafely(this.eventPublisher, {
      event: 'execution.waiting',
      executionId,
      workflowId: version.workflowId,
      workflowVersionId: version.id,
      status: ExecutionStatus.WAITING,
      wakeAt: wakeAt.toISOString(),
      ts: new Date().toISOString(),
    });
    void this.queue
      ?.enqueue(job)
      .catch(() =>
        this.logger.warn('Không đặt được lịch. Sẽ quét lại lượt chờ đến hạn.'),
      );
    return ExecutionStatus.WAITING;
  }
}

interface ProducedNodeOutputs {
  outputs: Map<string, Item[]>;
  offsets: Map<string, number>;
}

// An edge is active when its source ran and sent items to the output it
// leaves from; the main output of a single-output node is always active,
// even when empty, so a filter that drops everything still lets the next
// node run.
function collectNodeInputs(
  edges: WorkflowDefinition['edges'],
  produced: ReadonlyMap<string, ProducedNodeOutputs>,
  triggerItems: Item[],
): { activated: boolean; items: Item[]; inputSources: ItemSource[] } {
  if (edges.length === 0) {
    return { activated: true, items: triggerItems, inputSources: [] };
  }

  const items: Item[] = [];
  const inputSources: ItemSource[] = [];
  let activated = false;

  for (const edge of edges) {
    const upstream = produced.get(edge.source);
    const key = edgeOutput(edge);
    const sent = upstream?.outputs.get(key);
    if (!upstream || !sent) continue;
    if (key !== MAIN_OUTPUT && sent.length === 0) continue;

    const offset = upstream.offsets.get(key) ?? 0;
    sent.forEach((item, index) => {
      items.push(item);
      inputSources.push({
        nodeId: edge.source,
        index: offset + index,
        ...(edge.targetHandle === 'left' || edge.targetHandle === 'right'
          ? { targetHandle: edge.targetHandle }
          : {}),
      });
    });
    activated = true;
  }

  return { activated, items, inputSources };
}

function extractNodeConfig(
  node: WorkflowDefinition['nodes'][number],
): Record<string, unknown> {
  const config = node.data?.config;
  return config && typeof config === 'object' && !Array.isArray(config)
    ? (config as Record<string, unknown>)
    : {};
}

function computeOutputOffsets(
  outputs: ReadonlyMap<string, Item[]>,
): Map<string, number> {
  const offsets = new Map<string, number>();
  let offset = 0;
  for (const [key, sent] of outputs) {
    offsets.set(key, offset);
    offset += sent.length;
  }
  return offsets;
}
