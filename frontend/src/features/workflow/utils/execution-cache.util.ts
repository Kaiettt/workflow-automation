import type { ExecutionStreamEvent } from '../services/execution.service';
import type {
  ExecutionHistoryPage,
  ExecutionHistoryFilters,
  ExecutionResult,
  NodeExecutionStatus,
  NodeLogRecord,
} from '../types/execution.types';
import { isTerminalExecutionState } from './execution-status.util';

export function executionDetailQueryKey(executionId: string | null) {
  return ['execution', executionId] as const;
}

export function executionHistoryQueryKey(
  workflowId: string,
  workflowVersionId?: string,
  filters?: ExecutionHistoryFilters,
) {
  const key = ['execution-history', workflowId, workflowVersionId] as const;
  return filters?.status || filters?.from || filters?.to ? [...key, filters] as const : key;
}

export function updateExecutionHistoryStatus(
  page: ExecutionHistoryPage,
  execution: Pick<ExecutionResult, 'id' | 'status' | 'wakeAt'>,
): ExecutionHistoryPage {
  const index = page.items.findIndex((item) => item.id === execution.id);
  const item = page.items[index];
  if (!item || (item.status === execution.status && item.wakeAt === execution.wakeAt)) return page;
  if (shouldPreserveExecutionStatus(item.status, execution.status)) return page;

  const items = [...page.items];
  items[index] = { ...item, status: execution.status, wakeAt: execution.wakeAt };
  return { ...page, items };
}

const EXECUTION_STATUS_RANK: Record<string, number> = {
  QUEUED: 0,
  WAITING: 1,
  RUNNING: 1,
  SUCCESS: 2,
  FAILED: 2,
  CANCELLED: 2,
};

function shouldPreserveExecutionStatus(current: string, incoming: string): boolean {
  const incomingIsOlder =
    (EXECUTION_STATUS_RANK[incoming] ?? 0) < (EXECUTION_STATUS_RANK[current] ?? 0);
  return incomingIsOlder || (isTerminalExecutionState('', current) && incoming !== current);
}

const NODE_STATUS_RANK: Record<string, number> = {
  RUNNING: 1,
  SUCCESS: 2,
  FAILED: 2,
  SKIPPED: 2,
  TIMEOUT: 2,
};

const NODE_EVENT_STATUS = new Map<string, NodeExecutionStatus>([
  ['node.started', 'RUNNING'],
  ['node.completed', 'SUCCESS'],
  ['node.failed', 'FAILED'],
  ['node.skipped', 'SKIPPED'],
]);

export function mergeExecutionSnapshot(
  current: ExecutionResult | undefined,
  incoming: ExecutionResult,
): ExecutionResult {
  if (!current) return incoming;

  const preserveCurrentState = shouldPreserveExecutionStatus(current.status, incoming.status);

  return {
    ...current,
    ...incoming,
    status: preserveCurrentState ? current.status : incoming.status,
    startedAt: preserveCurrentState
      ? current.startedAt
      : (incoming.startedAt ?? current.startedAt),
    finishedAt: preserveCurrentState
      ? current.finishedAt
      : (incoming.finishedAt ?? current.finishedAt),
    durationMs: preserveCurrentState
      ? current.durationMs
      : (incoming.durationMs ?? current.durationMs),
    nodeLogs: mergeNodeLogs(current.nodeLogs ?? [], incoming.nodeLogs ?? []),
  };
}

export function applyExecutionStreamEvent(
  current: ExecutionResult | undefined,
  event: ExecutionStreamEvent,
): ExecutionResult | undefined {
  if (current && current.id !== event.executionId) return current;

  if (event.event === 'execution.snapshot') {
    const snapshot = event.payload;
    if (
      !snapshot ||
      typeof snapshot !== 'object' ||
      !('status' in snapshot) ||
      !('id' in snapshot) ||
      snapshot.id !== event.executionId
    ) {
      return current;
    }
    return mergeExecutionSnapshot(current, snapshot as ExecutionResult);
  }
  if (!current) return current;

  if (event.event.startsWith('execution.')) {
    const status =
      typeof event.status === 'string'
        ? event.status
        : event.event === 'execution.started'
          ? 'RUNNING'
          : event.event === 'execution.completed'
            ? 'SUCCESS'
            : event.event === 'execution.failed'
              ? 'FAILED'
              : event.event === 'execution.cancelled'
                ? 'CANCELLED'
                : current.status;
    return mergeExecutionSnapshot(current, {
      ...current,
      status,
      wakeAt: status === 'WAITING' && typeof event.wakeAt === 'string' ? event.wakeAt : null,
      startedAt:
        typeof event.startedAt === 'string'
          ? event.startedAt
          : current.startedAt,
      finishedAt:
        typeof event.finishedAt === 'string'
          ? event.finishedAt
          : current.finishedAt,
      durationMs:
        typeof event.durationMs === 'number'
          ? event.durationMs
          : current.durationMs,
    });
  }

  const mappedStatus = NODE_EVENT_STATUS.get(event.event);
  const nodeId = event.nodeId;
  if (!mappedStatus || typeof nodeId !== 'string') return current;

  const status = mappedStatus === 'FAILED' && event.status === 'TIMEOUT'
    ? 'TIMEOUT'
    : mappedStatus;
  const previousLog = current.nodeLogs?.find((log) => log.nodeId === nodeId);
  const eventLog: NodeLogRecord = {
    nodeId,
    nodeKey: typeof event.nodeKey === 'string' ? event.nodeKey : (previousLog?.nodeKey ?? 'unknown'),
    status,
    input: null,
    output: null,
    errorMessage:
      typeof event.errorMessage === 'string' ? event.errorMessage : null,
    startedAt: typeof event.startedAt === 'string'
      ? event.startedAt
      : status === 'RUNNING' ? event.ts : (previousLog?.startedAt ?? event.ts),
    finishedAt: status === 'RUNNING'
      ? null
      : typeof event.finishedAt === 'string' ? event.finishedAt : event.ts,
    durationMs: typeof event.durationMs === 'number' ? event.durationMs : null,
  };
  return {
    ...current,
    nodeLogs: mergeNodeLogs(current.nodeLogs ?? [], [eventLog]),
  };
}

function isOlderNodeLog(current: NodeLogRecord, incoming: NodeLogRecord): boolean {
  const currentRank = Object.hasOwn(NODE_STATUS_RANK, current.status)
    ? NODE_STATUS_RANK[current.status] : 0;
  const incomingRank = Object.hasOwn(NODE_STATUS_RANK, incoming.status)
    ? NODE_STATUS_RANK[incoming.status] : 0;
  const currentTime = Date.parse(current.finishedAt ?? current.startedAt);
  const incomingTime = Date.parse(incoming.finishedAt ?? incoming.startedAt);

  return incomingRank < currentRank ||
    incomingTime < currentTime ||
    (incomingRank === currentRank && incoming.status !== current.status &&
      Number.isFinite(currentTime) && !(incomingTime > currentTime));
}

function mergeNodeLogs(
  currentLogs: NodeLogRecord[],
  incomingLogs: NodeLogRecord[],
): NodeLogRecord[] {
  const merged = new Map(currentLogs.map((log) => [log.nodeId, log]));
  for (const incoming of incomingLogs) {
    const current = merged.get(incoming.nodeId);
    if (current && isOlderNodeLog(current, incoming)) continue;
    merged.set(incoming.nodeId, {
      ...current,
      ...incoming,
      input: incoming.input ?? current?.input ?? null,
      output: incoming.output ?? current?.output ?? null,
      errorMessage: incoming.errorMessage ?? current?.errorMessage ?? null,
      durationMs: incoming.durationMs ?? (current?.status === incoming.status
        ? current.durationMs
        : incoming.durationMs),
    });
  }
  return [...merged.values()];
}
