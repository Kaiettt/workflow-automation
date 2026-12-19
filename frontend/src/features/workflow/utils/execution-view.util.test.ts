import { describe, expect, it } from 'vitest';
import { mapExecutionNodeStates } from './execution-view.util';
import type { NodeLogRecord } from '../types/execution.types';

function nodeLog(nodeId: string, status: string, fields: Partial<NodeLogRecord> = {}): NodeLogRecord {
  return {
    nodeId,
    nodeKey: 'trigger.manual',
    status,
    startedAt: '2026-11-08T10:00:00.000Z',
    input: null,
    output: null,
    ...fields,
  };
}

describe('mapExecutionNodeStates', () => {
  it('maps persisted node logs and leaves unstarted nodes pending', () => {
    const states = mapExecutionNodeStates(
      ['pending', 'running', 'success', 'failed', 'skipped'],
      [
        nodeLog('running', 'RUNNING'),
        nodeLog('success', 'SUCCESS', { durationMs: 42 }),
        nodeLog('failed', 'FAILED', { errorMessage: 'Request failed' }),
        nodeLog('skipped', 'SKIPPED'),
      ],
    );

    expect(states.get('pending')).toEqual({ status: 'idle' });
    expect(states.get('running')).toEqual({ status: 'running' });
    expect(states.get('success')).toEqual({
      status: 'success',
      outputSummary: 'Đã hoàn tất (42 ms)',
      durationMs: 42,
    });
    expect(states.get('failed')).toEqual({
      status: 'failed',
      errorMessage: 'Request failed',
    });
    expect(states.get('skipped')).toEqual({ status: 'skipped' });
  });

  it('keeps timeouts distinct and treats unfamiliar statuses as unknown', () => {
    const states = mapExecutionNodeStates(
      ['timeout', 'unknown', 'success'],
      [
        nodeLog('timeout', 'TIMEOUT', { errorMessage: 'Time limit reached' }),
        nodeLog('unknown', 'FUTURE_STATUS'),
        nodeLog('success', 'SUCCESS', { durationMs: null }),
      ],
    );

    expect(states.get('timeout')).toEqual({
      status: 'timeout',
      errorMessage: 'Time limit reached',
    });
    expect(states.get('unknown')).toEqual({ status: 'unknown' });
    expect(states.get('success')).toEqual({ status: 'success', outputSummary: 'Đã hoàn tất' });
  });
});
