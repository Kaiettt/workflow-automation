import {
  build,
  trigger,
  sheetNode,
  aggregateNode,
  gmailNode,
} from '@test/support/execution/start-execution.test-support';
import {
  NodeKeys,
  ExecutionStatus,
} from '@app/execution/domain/constants/execution.constants';
const node = (id: string, key: string, config: unknown) => ({
  id,
  data: { key, name: id, config },
});
const sheets = (id: string, config: Record<string, unknown>) =>
  node(id, sheetNode.data.key, { ...sheetNode.data.config, ...config });
const edge = (source: string, target: string, sourceHandle?: string) => ({
  source,
  target,
  sourceHandle,
});
const append = () =>
  jest
    .fn()
    .mockResolvedValue({ data: { updates: { updatedRange: 'Sheet1!A3:B3' } } });
it.each([false, true])(
  'U02 two unique products then a single summary, write failure=%s',
  async (fail) => {
    const write = append();
    if (fail) write.mockRejectedValueOnce(new Error());
    const nodes = [
      trigger,
      sheetNode,
      aggregateNode,
      node('split', NodeKeys.SPLIT_OUT, { fieldPath: 'items' }),
      node('dedup', NodeKeys.REMOVE_DUPLICATES, { keyPaths: 'line.id' }),
      sheets('write', {
        operation: 'append',
        columns: [{ name: 'id', value: '{{$json.line.id}}' }],
      }),
      node('summary', NodeKeys.DATA_AGGREGATE, {}),
      gmailNode({ to: 'a@example.com', subject: 'Đơn', body: 'Đã ghi' }),
    ];
    const { run, send } = build(
      { nodes, edges: nodes.slice(1).map((n, i) => edge(nodes[i].id, n.id)) },
      { rows: [['id'], ['A'], ['A'], ['B']], append: write },
    );
    expect((await run()).status).toBe(
      fail ? ExecutionStatus.FAILED : ExecutionStatus.SUCCESS,
    );
    expect(write).toHaveBeenCalledTimes(fail ? 1 : 2);
    expect(send).toHaveBeenCalledTimes(fail ? 0 : 1);
  },
);
it.each(['A', 'B'])(
  'U03 routes customer %s through exactly one write',
  async (id) => {
    const write = append(),
      update = jest.fn().mockResolvedValue({});
    const key = { keyColumn: 'id', keyValue: id };
    const columns = [{ name: 'name', value: 'An' }];
    const nodes = [
      trigger,
      sheets('find', { operation: 'find', ...key }),
      node('branch', NodeKeys.LOGIC_IF, {
        conditions: [
          {
            value1: '{{$json.sheets.found}}',
            operator: 'equals',
            value2: 'true',
          },
        ],
      }),
      sheets('update', {
        operation: 'update',
        ...key,
        columns,
        rowNumber: '{{$json.sheets.rowNumber}}',
        replaceResult: true,
      }),
      sheets('add', { operation: 'append', columns, replaceResult: true }),
    ];
    const { run } = build(
      {
        nodes,
        edges: [
          edge('trigger', 'find'),
          edge('find', 'branch'),
          edge('branch', 'update', 'out:true'),
          edge('branch', 'add', 'out:false'),
        ],
      },
      {
        rows: [
          ['id', 'name'],
          ['A', 'Anh'],
        ],
        append: write,
        batchUpdate: update,
      },
    );
    expect((await run()).status).toBe(ExecutionStatus.SUCCESS);
    expect(write).toHaveBeenCalledTimes(id === 'A' ? 0 : 1);
    expect(update).toHaveBeenCalledTimes(id === 'A' ? 1 : 0);
  },
);
