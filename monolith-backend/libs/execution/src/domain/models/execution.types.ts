import { ExecutionStatus, TriggerType } from '../constants/execution.constants';

export interface WorkflowVersionForExecution {
  id: string;
  workflowId: string;
  definition: unknown;
  workflowOwnerId: string;
}

export interface ExecutionRecord {
  id: string;
  workflowId: string;
  workflowVersionId: string;
  triggerType: TriggerType;
  // null when nobody pressed Run (webhook).
  triggeredById: string | null;
  idempotencyKey?: string;
  // QUEUED until claimed by the worker, then RUNNING.
  status: ExecutionStatus.QUEUED | ExecutionStatus.RUNNING;
  queuedAt: Date;
  startedAt: Date | null;
  // Normalized trigger payload, kept for debugging.
  context?: unknown;
}

export interface ExecutionStartRecord {
  id: string;
  workflowId: string;
  workflowVersionId: string;
  triggerType: TriggerType;
  status: ExecutionStatus;
  queuedAt: Date;
  startedAt: Date | null;
}

export interface ExecutionHistoryQuery {
  workflowId: string;
  ownerId: string;
  workflowVersionId?: string;
  cursor?: string;
  limit: number;
  status?: ExecutionStatus;
  from?: Date;
  to?: Date;
}

export interface ExecutionHistoryItem {
  wakeAt?: Date | null;
  id: string;
  workflowId: string;
  workflowVersionId: string;
  triggerType: TriggerType;
  status: ExecutionStatus;
  queuedAt: Date;
  startedAt: Date | null;
  finishedAt: Date | null;
  durationMs: number | null;
}

export interface ExecutionHistoryPage {
  items: ExecutionHistoryItem[];
  nextCursor: string | null;
}

export interface NodeLogRecord {
  nodeId: string;
  nodeKey: string;
  // SKIPPED: no incoming edge was activated, so the node did not run.
  status:
    | Exclude<
        ExecutionStatus,
        | ExecutionStatus.QUEUED
        | ExecutionStatus.CANCELLED
        | ExecutionStatus.WAITING
      >
    | 'SKIPPED'
    | 'TIMEOUT';
  input: unknown;
  output: unknown;
  errorMessage?: string;
  errorCode?: string;
  startedAt: Date;
  finishedAt: Date | null;
}

export interface ResolvedCredential {
  connectorKey: string;
  secret: unknown;
}

export interface ExecutionResultNodeLog {
  id: string;
  nodeId: string;
  nodeKey: string;
  status: string;
  input: unknown;
  output: unknown;
  errorMessage: string | null;
  startedAt: Date;
  finishedAt: Date | null;
  durationMs: number | null;
}

export interface ExecutionResultRecord {
  wakeAt?: Date | null;
  id: string;
  workflowId: string;
  workflowVersionId: string;
  triggerType: TriggerType;
  status: ExecutionStatus;
  queuedAt: Date;
  startedAt: Date | null;
  finishedAt: Date | null;
  durationMs: number | null;
  nodeLogs: ExecutionResultNodeLog[];
}
