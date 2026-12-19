import { describe, expect, it } from 'vitest';
import {
  applyExecutionStreamEvent,
  mergeExecutionSnapshot,
} from './execution-cache.util';
import type { ExecutionResult, NodeLogRecord } from '../types/execution.types';

const completedLog: NodeLogRecord = {
  nodeId: 'node-1',
  nodeKey: 'trigger.manual',
  status: 'SUCCESS',
  input: null,
  output: null,
  startedAt: '2026-11-08T10:00:00.000Z',
  finishedAt: '2026-11-08T10:00:01.000Z',
};

const runningExecution: ExecutionResult = {
  id: 'execution-1',
  workflowId: 'workflow-1',
  workflowVersionId: 'version-1',
  status: 'RUNNING',
  startedAt: '2026-11-08T10:00:00.000Z',
  nodeLogs: [completedLog],
};

describe('execution cache merging', () => {
  it('does not let an older snapshot regress execution or node state', () => {
    const merged = mergeExecutionSnapshot(runningExecution, {
      ...runningExecution,
      status: 'QUEUED',
      startedAt: null,
      nodeLogs: [{
        nodeId: 'node-1',
        nodeKey: 'trigger.manual',
        status: 'RUNNING',
        input: null,
        output: null,
        startedAt: '2026-11-08T10:00:00.000Z',
        finishedAt: null,
      }],
    });

    expect(merged.status).toBe('RUNNING');
    expect(merged.nodeLogs?.[0].status).toBe('SUCCESS');
  });

  it('preserves a terminal execution when an older running snapshot arrives', () => {
    const terminal = { ...runningExecution, status: 'FAILED' };
    const merged = mergeExecutionSnapshot(terminal, runningExecution);

    expect(merged.status).toBe('FAILED');
  });

  it('keeps already-loaded node details when a lifecycle event omits them', () => {
    const executionWithOutput: ExecutionResult = {
      ...runningExecution,
      nodeLogs: [{
        ...completedLog,
        output: [{ json: { ok: true } }],
      }],
    };
    const merged = applyExecutionStreamEvent(executionWithOutput, {
      event: 'node.completed',
      executionId: 'execution-1',
      nodeId: 'node-1',
      nodeKey: 'trigger.manual',
      status: 'SUCCESS',
      ts: '2026-11-08T10:00:01.000Z',
    });

    expect(merged?.nodeLogs?.[0]).toMatchObject({
      status: 'SUCCESS',
      output: [{ json: { ok: true } }],
    });
  });

  it('applies lifecycle events without requiring private node payload data', () => {
    const merged = applyExecutionStreamEvent(runningExecution, {
      event: 'node.started',
      executionId: 'execution-1',
      nodeId: 'node-2',
      nodeKey: 'logic.filter',
      status: 'RUNNING',
      ts: '2026-11-08T10:00:02.000Z',
    });

    expect(merged?.nodeLogs?.find((log) => log.nodeId === 'node-2')).toMatchObject({
      status: 'RUNNING',
      input: null,
      output: null,
    });
  });

  it.each([
    ['node.started', 'RUNNING'],
    ['node.completed', 'SUCCESS'],
    ['node.failed', 'FAILED'],
    ['node.skipped', 'SKIPPED'],
  ])('maps %s even when the status field is missing', (event, status) => {
    const merged = applyExecutionStreamEvent(runningExecution, {
      event,
      executionId: 'execution-1',
      nodeId: 'node-2',
      ts: '2026-11-08T10:00:02.000Z',
    });

    expect(merged?.nodeLogs?.find((log) => log.nodeId === 'node-2')?.status)
      .toBe(status);
  });

  it('ignores unknown node events and preserves a timeout in a failure event', () => {
    const base = {
      executionId: 'execution-1',
      nodeId: 'node-2',
      ts: '2026-11-08T10:00:02.000Z',
    };

    expect(applyExecutionStreamEvent(runningExecution, { ...base, event: 'node.progress' }))
      .toBe(runningExecution);
    expect(applyExecutionStreamEvent(runningExecution, {
      ...base, event: 'node.failed', status: 'TIMEOUT',
    })?.nodeLogs?.find((log) => log.nodeId === 'node-2')?.status).toBe('TIMEOUT');
  });

  it('preserves the newer outcome when an older terminal event or snapshot arrives', () => {
    const old = '2026-11-08T10:00:00.500Z';
    const fromEvent = applyExecutionStreamEvent(runningExecution, {
      event: 'node.failed',
      executionId: 'execution-1',
      nodeId: 'node-1',
      status: 'FAILED',
      ts: old,
    });
    const fromSnapshot = mergeExecutionSnapshot(runningExecution, {
      ...runningExecution,
      nodeLogs: [{
        ...completedLog,
        finishedAt: old,
        status: 'FAILED',
      }],
    });

    expect(fromEvent?.nodeLogs?.[0].status).toBe('SUCCESS');
    expect(fromSnapshot.nodeLogs?.[0].status).toBe('SUCCESS');
  });

  it('preserves timing from a snapshot when an event omits those fields', () => {
    const nodeLogs = runningExecution.nodeLogs?.map((log) => ({ ...log, durationMs: 0 }));
    const merged = applyExecutionStreamEvent({ ...runningExecution, nodeLogs }, {
      event: 'node.completed',
      executionId: 'execution-1',
      nodeId: 'node-1',
      ts: '2026-11-08T10:00:01.000Z',
    });

    expect(merged?.nodeLogs?.[0]).toMatchObject({
      startedAt: '2026-11-08T10:00:00.000Z',
      finishedAt: '2026-11-08T10:00:01.000Z',
      durationMs: 0,
    });
  });

  it('keeps the selected execution when an old stream sends a node event or snapshot', () => {
    const base = { executionId: 'previous', ts: '2026-11-08T10:00:02.000Z' };
    expect(applyExecutionStreamEvent(runningExecution, {
      ...base,
      event: 'node.started',
      nodeId: 'old-node',
    })).toBe(runningExecution);
    expect(applyExecutionStreamEvent(runningExecution, {
      ...base,
      event: 'execution.snapshot',
      payload: { ...runningExecution, id: 'previous' },
    })).toBe(runningExecution);
  });
});

it('accepts waiting, resume and cancellation without reviving terminal runs', () => {
  const wakeAt = '2030-01-01T00:00:00Z';
  const event = { executionId: runningExecution.id, ts: wakeAt, event: 'execution.waiting', status: 'WAITING', wakeAt };
  const waiting = applyExecutionStreamEvent(runningExecution, event);
  expect(waiting).toMatchObject({ status: 'WAITING', wakeAt });
  expect(applyExecutionStreamEvent(waiting, { ...event, event: 'execution.started', status: 'RUNNING' })).toMatchObject({ status: 'RUNNING', wakeAt: null });
  const cancelled = applyExecutionStreamEvent(waiting, { ...event, event: 'execution.cancelled', status: 'CANCELLED' });
  expect(applyExecutionStreamEvent(cancelled, event)?.status).toBe('CANCELLED');
});
