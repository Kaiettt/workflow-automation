import { OnceExecutionStrategy } from '@app/execution/application/services/strategies/once-execution.strategy';
import { NodeConfigResolver } from '@app/execution/application/services/node-config-resolver';
import { ExecutionRepository } from '@app/execution/domain/repositories/execution.repository';
import { GOOGLE_SHEET_READ_ROWS_CONFIG_SCHEMA } from '../../../../prisma/mvp-node-schemas';
import {
  SplitOutExecutor,
  RemoveDuplicatesExecutor,
} from '@app/execution/application/executors/list-executors';
import { GoogleSheetReadRowsExecutor } from '@app/execution/application/executors/google-sheet-read-rows-executor';
it('S01 D01 keeps distinct order lines and source indices', async () => {
  const split = new SplitOutExecutor(),
    unique = new RemoveDuplicatesExecutor();
  const items = [
    { json: { id: 'A', p: [1, 1] } },
    { json: { id: 'B', p: [1] } },
  ];
  const lines = await split.execute({
    config: split.parseConfig({ fieldPath: 'p' }),
    items,
  });
  expect(lines.map((i) => i.pairedItem)).toEqual([0, 0, 1]);
  expect(
    await unique.execute({
      items: lines,
      config: unique.parseConfig({ keyPaths: ['id', 'line'] }),
    }),
  ).toEqual([
    { json: { id: 'A', line: 1 }, pairedItem: 0 },
    { json: { id: 'B', line: 1 }, pairedItem: 2 },
  ]);
});
it('S02 S03 D02 D03 validates lists and typed keys', async () => {
  const split = new SplitOutExecutor(),
    unique = new RemoveDuplicatesExecutor();
  const run = (p: unknown) =>
    split.execute({
      items: [{ json: { p } }],
      config: split.parseConfig({ fieldPath: 'p' }),
    });
  expect(await run([])).toEqual([]);
  expect(await run([0, false, null])).toHaveLength(3);
  await expect(run(1)).rejects.toThrow();
  await expect(run(Array(10001).fill(1))).rejects.toThrow();
  const dedup = (values: unknown[]) =>
    unique.execute({
      items: values.map((id) => ({ json: { id } })),
      config: unique.parseConfig({ keyPaths: ['id'] }),
    });
  expect(await dedup([1, '1', 0, false, 1])).toHaveLength(4);
  await expect(dedup([null])).rejects.toThrow();
});
const base = { credential_id: 'id', spreadsheet_id: 's', sheet_name: 'Tab' };
const credential = {
  refresh_token: 'secret',
  scope: 'https://www.googleapis.com/auth/spreadsheets',
};
const get = jest.fn().mockResolvedValue({
  data: {
    values: [
      ['id', 'name'],
      ['A', 'a'],
    ],
  },
});
const append = jest
  .fn()
  .mockResolvedValue({ data: { updates: { updatedRange: 'Tab!A3:B3' } } });
const batchUpdate = jest.fn().mockResolvedValue({});
const sheets = new GoogleSheetReadRowsExecutor(() => ({
  spreadsheets: { values: { get, append, batchUpdate } },
}));
const run = (args: Record<string, unknown>, auth = credential) =>
  sheets.execute({
    config: sheets.parseConfig({ ...base, ...args }),
    credential: auth,
    items: [{ json: { id: 'A' } }],
  });
it('G02 G03 finds rows and refuses ambiguous matches', async () => {
  const args = { operation: 'find', keyColumn: 'id', keyValue: 'A' };
  expect(await run(args)).toMatchObject([
    { json: { sheets: { found: true, rowNumber: 2 } } },
  ]);
  expect(await run({ ...args, keyValue: 'B' })).toMatchObject([
    { json: { sheets: { found: false, rowNumber: null } } },
  ]);
  get.mockResolvedValueOnce({ data: { values: [['id'], ['A'], ['A']] } });
  await expect(run(args)).rejects.toThrow(/trùng/);
});
it('G04 G05 G06 G07 validates grants, writes RAW and stops on uncertain outcomes', async () => {
  const args = { operation: 'append', columns: { name: '=1' } };
  await expect(run(args, { ...credential, scope: '' })).rejects.toThrow(
    /quyền/,
  );
  expect(await run(args)).toMatchObject([
    { json: { sheets: { rowNumber: 3 } } },
  ]);
  expect(append).toHaveBeenCalledWith(
    expect.objectContaining({ valueInputOption: 'RAW' }),
    expect.anything(),
  );
  const update = {
    ...args,
    operation: 'update',
    rowNumber: 2,
    keyColumn: 'id',
    keyValue: 'A',
  };
  await run(update);
  expect(batchUpdate).toHaveBeenCalledTimes(1);
  await expect(run({ ...update, rowNumber: 3 })).rejects.toThrow();
  append.mockRejectedValueOnce(new Error('secret'));
  await expect(run(args)).rejects.toThrow(/chưa rõ/);
});

it('G07 resolves every input and checkpoints uncertain writes', async () => {
  const repo = {
    resolveCredential: jest
      .fn()
      .mockResolvedValue({ connectorKey: 'google', secret: credential }),
  } as unknown as ExecutionRepository;
  const strategy = new OnceExecutionStrategy(new NodeConfigResolver(repo));
  const progress = jest.fn().mockResolvedValue(undefined);
  append
    .mockClear()
    .mockResolvedValueOnce({ data: { updates: { updatedRange: 'Tab!A4:B4' } } })
    .mockRejectedValueOnce(new Error());
  await expect(
    strategy.execute(
      sheets,
      {
        ...base,
        credential_id: '00000000-0000-0000-0000-000000000001',
        operation: 'append',
        columns: [{ name: 'name', value: '{{$json.id}}' }],
      },
      {
        node: { id: 'n', data: { key: sheets.key } },
        executionId: 'e',
        workflowId: 'w',
        credentialOwnerId: 'u',
        names: new Map(),
        runs: [],
        items: ['A', 'B', 'C'].map((id) => ({ json: { id } })),
        configSchema: GOOGLE_SHEET_READ_ROWS_CONFIG_SCHEMA,
      },
      progress,
    ),
  ).rejects.toThrow(/Đã ghi 1 mục/);
  expect(append).toHaveBeenCalledTimes(2);
  expect(append).toHaveBeenNthCalledWith(
    2,
    expect.objectContaining({ requestBody: { values: [[null, 'B']] } }),
    expect.anything(),
  );
  expect(progress).toHaveBeenLastCalledWith({
    written: 1,
    unconfirmed: 2,
    pending: 1,
  });
});
