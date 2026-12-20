import type { NodeExecutionStatus, NodeLogRecord } from '../types/execution.types';

export type ExecutionNodeViewStatus = 'idle' | 'unknown' | Lowercase<NodeExecutionStatus>;

const NODE_VIEW_STATUS: ReadonlyMap<string, Lowercase<NodeExecutionStatus>> = new Map([
  ['RUNNING', 'running'],
  ['SUCCESS', 'success'],
  ['FAILED', 'failed'],
  ['SKIPPED', 'skipped'],
  ['TIMEOUT', 'timeout'],
]);

export function getExecutionNodeViewStatus(status: string): Exclude<ExecutionNodeViewStatus, 'idle'> {
  return NODE_VIEW_STATUS.get(status) ?? 'unknown';
}

export function formatNodeExecutionDuration(durationMs?: number | null): string | undefined {
  if (durationMs == null || !Number.isFinite(durationMs) || durationMs < 0) return undefined;
  return `${durationMs.toLocaleString('vi-VN')} ms`;
}

export interface ExecutionNodeViewState {
  status: ExecutionNodeViewStatus;
  outputSummary?: string;
  errorMessage?: string;
  durationMs?: number;
}

export function mapExecutionNodeStates(
  nodeIds: readonly string[],
  nodeLogs: readonly NodeLogRecord[],
): Map<string, ExecutionNodeViewState> {
  const states = new Map<string, ExecutionNodeViewState>();
  for (const nodeId of nodeIds) {
    states.set(nodeId, { status: 'idle' });
  }

  for (const log of nodeLogs) {
    if (!states.has(log.nodeId)) continue;

    const status = getExecutionNodeViewStatus(log.status);
    const state: ExecutionNodeViewState = { status };

    if (status === 'success') {
      const duration = formatNodeExecutionDuration(log.durationMs);
      state.outputSummary = duration ? `Đã hoàn tất (${duration})` : 'Đã hoàn tất';
    }
    if ((status === 'failed' || status === 'timeout') && log.errorMessage) {
      state.errorMessage = log.errorMessage;
    }
    if (log.durationMs != null) state.durationMs = log.durationMs;
    states.set(log.nodeId, state);
  }

  return states;
}
