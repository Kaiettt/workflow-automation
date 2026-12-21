import { wakeTime } from '@app/shared/utils/wait-config';
import { validateWorkflowDraft } from '@app/designer/application/utils/workflow-validation.util';
import { trigger } from '@test/support/execution/start-execution.test-support';
it.each([
  { durationSeconds: 0 },
  { durationSeconds: 2592001 },
  { until: '2030-01-01T12:00:00' },
  { durationSeconds: 5, until: '2030-01-01T12:00:00Z' },
])('W03 blocks invalid wait %j', (config) => {
  const nodes = [
    trigger,
    { id: 'wait', data: { key: 'control.wait', config } },
  ];
  const types = new Map(
    nodes.map((n) => [
      n.data.key,
      {
        key: n.data.key,
        category: n.id === 'trigger' ? 'TRIGGER' : 'LOGIC',
        configSchema: {},
      },
    ]),
  );
  expect(
    validateWorkflowDraft(
      { nodes, edges: [{ source: 'trigger', target: 'wait' }] },
      types,
    ).issues,
  ).toContainEqual(
    expect.objectContaining({ code: 'INVALID_WAIT', nodeId: 'wait' }),
  );
});
it('W03 applies offsets, past times and maximum duration', () => {
  const now = Date.parse('2026-01-02T00:00:00Z');
  expect(wakeTime({ until: '2026-01-01T07:00:00+07:00' }, now).getTime()).toBe(
    now - 86400000,
  );
  expect(wakeTime({ durationSeconds: 2592000 }, now).getTime()).toBe(
    now + 2592000000,
  );
});
