import {
  build,
  trigger,
  sheetNode,
  logOf,
} from '@test/support/execution/start-execution.test-support';
import { ExecutionStatus } from '@app/execution/domain/constants/execution.constants';
import { validateWorkflowDraft } from '@app/designer/application/utils/workflow-validation.util';
const key = 'data.mergeByKey';
const node = (id: string, type: string, config: Record<string, unknown>) => ({
  id,
  data: { key: type, name: id, config },
});
const edge = (source: string, target: string, targetHandle?: string) => ({
  source,
  target,
  targetHandle,
});
function flow(mode = 'left', right = 'yes') {
  const nodes = [
    trigger,
    sheetNode,
    node('left', 'logic.filter', {
      field: 'type',
      operator: 'equals',
      value: 'order',
    }),
    node('right', 'logic.filter', {
      field: 'active',
      operator: 'equals',
      value: right,
    }),
    node('join', key, { leftKey: 'id', rightKey: 'id', mode }),
  ];
  return {
    nodes,
    edges: [
      edge('trigger', 'sheet'),
      edge('sheet', 'right'),
      edge('sheet', 'left'),
      edge('right', 'join', 'right'),
      edge('left', 'join', 'left'),
    ],
  };
}
const rows = [
  ['id', 'type', 'active'],
  ['A', 'order', 'no'],
  ['B', 'order', 'no'],
  ['A', 'order', 'no'],
  ['A', 'customer', 'yes'],
];
it.each([
  ['left', 'yes', 3],
  ['inner', 'yes', 2],
  ['left', 'none', 3],
  ['inner', 'none', 0],
] as const)('M01 M02 %s %s', async (mode, right, size) => {
  for (const reverse of [false, true]) {
    const def = flow(mode, right);
    if (reverse) def.edges.reverse();
    const result = await build(JSON.parse(JSON.stringify(def)) as unknown, {
      rows,
    }).run();
    expect(result.status).toBe(ExecutionStatus.SUCCESS);
    const output = logOf(result.nodeLogs, key)?.output;
    expect(output).toHaveLength(size);
    if (size)
      expect(output).toMatchObject(
        Array.from({ length: size }, (_, i) => ({
          json: {
            id: size === 3 && i === 1 ? 'B' : 'A',
            customer:
              right === 'yes' && !(size === 3 && i === 1)
                ? { type: 'customer' }
                : null,
          },
        })),
      );
  }
});
it('M03 fails on duplicated right keys', async () => {
  expect(
    (await build(flow(), { rows: [...rows, ['A', 'customer', 'yes']] }).run())
      .status,
  ).toBe(ExecutionStatus.FAILED);
});
it.each(['left', undefined, 'other'])('M04 rejects broken port %s', (port) => {
  const def = flow();
  def.edges[3].targetHandle = port;
  const types = new Map(
    def.nodes.map((n) => [
      n.data.key,
      {
        key: n.data.key,
        category: n.id === 'trigger' ? 'TRIGGER' : 'DATA_PROCESSING',
        configSchema: {},
      },
    ]),
  );
  expect(validateWorkflowDraft(def, types).issues).toContainEqual(
    expect.objectContaining({ nodeId: 'join', code: 'INVALID_MERGE_INPUTS' }),
  );
});
it('M02 handles skipped IF output without waiting or replaying the other port', async () => {
  const branch = node('branch', 'logic.if', {
    conditions: [{ value1: 'yes', operator: 'equals', value2: 'yes' }],
  });
  const join = node('join', key, { leftKey: 'id', rightKey: 'id' });
  const def = {
    nodes: [trigger, sheetNode, branch, join],
    edges: [
      edge('trigger', 'sheet'),
      edge('sheet', 'branch'),
      { ...edge('branch', 'join', 'left'), sourceHandle: 'out:true' },
      { ...edge('branch', 'join', 'right'), sourceHandle: 'out:false' },
    ],
  };
  const result = await build(def, { rows: [['id'], ['A']] }).run();
  expect(result.status).toBe(ExecutionStatus.SUCCESS);
  expect(logOf(result.nodeLogs, key)?.output).toMatchObject([
    { json: { id: 'A', customer: null } },
  ]);
});
it('M01 records the matched right source and keeps left pairing', async () => {
  const result = await build(flow(), { rows }).run();
  expect(logOf(result.nodeLogs, key)?.output).toMatchObject([
    { pairedItem: 1, matchedSource: { nodeId: 'right', index: 0 } },
    { pairedItem: 2 },
    { pairedItem: 3, matchedSource: { nodeId: 'right', index: 0 } },
  ]);
});
it('M03 rejects missing keys and output collisions', async () => {
  for (const config of [
    { rightKey: 'missing' },
    { leftKey: 'missing' },
    { outputField: 'type' },
  ]) {
    const def = flow();
    def.nodes[4] = node('join', key, {
      leftKey: 'id',
      rightKey: 'id',
      ...config,
    });
    expect((await build(def, { rows }).run()).status).toBe(
      ExecutionStatus.FAILED,
    );
  }
});
