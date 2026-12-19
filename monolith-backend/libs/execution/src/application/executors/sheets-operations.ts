import type {
  GoogleSheetReadRowsConfig as Config,
  GoogleSheetsClient,
} from './google-sheet-read-rows-executor';
import type { Item } from '../../domain/models/item';
type Client = GoogleSheetsClient['spreadsheets']['values'];
function column(index: number): string {
  return (
    (index >= 26 ? column(Math.floor(index / 26) - 1) : '') +
    String.fromCharCode(65 + (index % 26))
  );
}
async function load(client: Client, spreadsheetId: string, range: string) {
  try {
    return (await client.get({ spreadsheetId, range })).data.values ?? [];
  } catch {
    throw new Error(
      'Không đọc được bảng. Kiểm tra quyền truy cập và hạn mức Google Sheets.',
    );
  }
}
function locate(
  rows: unknown[][],
  c: Config,
  cache = new Map<number, Map<string, number>>(),
) {
  const headers = (rows[0] ?? []).map(String);
  if (
    !headers.length ||
    headers.some((h) => !h.trim()) ||
    new Set(headers).size !== headers.length
  )
    throw new Error('Tiêu đề trống hoặc trùng');
  if (c.operation === 'append') return { headers, index: -1 };
  const k = headers.indexOf(c.keyColumn ?? '');
  if (k < 0 || !String(c.keyValue ?? '').trim())
    throw new Error('Thiếu cột hoặc giá trị khóa');
  let lookup = cache.get(k);
  if (!lookup) {
    lookup = new Map<string, number>();
    for (let i = 1; i < rows.length; i++) {
      const cell = rows[i][k];
      const value =
        typeof cell === 'string' ||
        typeof cell === 'number' ||
        typeof cell === 'boolean'
          ? String(cell)
          : '';
      if (value.trim()) lookup.set(value, lookup.has(value) ? -2 : i);
    }
    cache.set(k, lookup);
  }
  const index = lookup.get(String(c.keyValue)) ?? -1;
  if (index === -2)
    throw new Error('Khóa trùng. Hãy chọn cột có giá trị duy nhất.');
  if (c.operation === 'update' && (index < 1 || index + 1 !== c.rowNumber))
    throw new Error('Hàng đã thay đổi. Hãy tìm lại.');
  return { headers, index };
}
export async function applySheetsOperation(
  client: Client,
  items: Item[],
  configs: Config[],
  scope: unknown,
  reportProgress?: (progress: Record<string, unknown>) => Promise<void>,
): Promise<Item[]> {
  if (!items.length) return [];
  const { operation, spreadsheet_id: spreadsheetId, sheet_name } = configs[0];
  if (
    operation !== 'find' &&
    (typeof scope !== 'string' ||
      !scope
        .split(/\s+/)
        .includes('https://www.googleapis.com/auth/spreadsheets'))
  )
    throw new Error('Hãy kết nối lại Google để cấp quyền ghi bảng tính.');
  const range = "'" + sheet_name.replaceAll("'", "''") + "'";
  const rows = await load(client, spreadsheetId, range);
  const cache = new Map<number, Map<string, number>>();
  const targets = new Set<number>();
  const plans = configs.map((c, i) => {
    const { headers, index } = locate(rows, c, cache);
    const field = c.outputField ?? 'sheets';
    if (
      Object.prototype.hasOwnProperty.call(items[i].json, field) &&
      !c.replaceResult
    )
      throw new Error('Đã có trường ' + field + '. Hãy đổi tên kết quả.');
    const entries = Array.isArray(c.columns)
      ? c.columns.map((v) => [v.name, v.value] as const)
      : Object.entries(c.columns ?? {});
    if (
      operation !== 'find' &&
      (!entries.length ||
        new Set(entries.map(([k]) => k)).size !== entries.length ||
        entries.some(
          ([k]) =>
            !headers.includes(k) ||
            (operation === 'update' && k === c.keyColumn),
        ))
    )
      throw new Error('Kiểm tra tên cột, cột trùng hoặc cột khóa.');
    if (operation === 'update' && targets.has(index))
      throw new Error('Trùng hàng cập nhật');
    targets.add(index);
    return { c, headers, index, field, entries };
  });
  const out: Item[] = [];
  for (const [i, { c, headers, index, field, entries }] of plans.entries()) {
    let result: Record<string, unknown>;
    if (operation === 'find') {
      result = {
        found: index > 0,
        rowNumber: index > 0 ? index + 1 : null,
        row:
          index > 0
            ? Object.fromEntries(
                headers.map((h, j) => [h, rows[index][j] ?? '']),
              )
            : null,
      };
    } else {
      let rowNumber = c.rowNumber;
      const progress = 'Đã ghi ' + i + ' mục. ';
      if (operation === 'update') {
        try {
          const fresh = locate(await load(client, spreadsheetId, range), c);
          if (JSON.stringify(fresh.headers) !== JSON.stringify(headers))
            throw new Error();
        } catch {
          throw new Error(
            progress + 'Không xác minh được hàng hoặc tiêu đề. Hãy tìm lại.',
          );
        }
      }
      await reportProgress?.({
        written: i,
        unconfirmed: i + 1,
        pending: items.length - i - 1,
      });
      try {
        if (operation === 'append' && client.append) {
          const values = Object.fromEntries(entries);
          const response = await client.append(
            {
              spreadsheetId,
              range: range + '!A1:' + column(headers.length - 1),
              valueInputOption: 'RAW',
              insertDataOption: 'INSERT_ROWS',
              requestBody: {
                values: [
                  headers.map((h) =>
                    Object.prototype.hasOwnProperty.call(values, h)
                      ? values[h]
                      : null,
                  ),
                ],
              },
            },
            { retry: false },
          );
          rowNumber = Number(
            response.data.updates?.updatedRange?.match(/!([A-Z]+)(\d+)/)?.[2],
          );
          if (!rowNumber || rowNumber < 2) throw new Error();
        } else if (operation === 'update' && client.batchUpdate) {
          await client.batchUpdate(
            {
              spreadsheetId,
              requestBody: {
                valueInputOption: 'RAW',
                data: entries.map(([name, v]) => ({
                  range:
                    range +
                    '!' +
                    column(headers.indexOf(name)) +
                    String(rowNumber),
                  values: [[v]],
                })),
              },
            },
            { retry: false },
          );
        } else throw new Error();
      } catch {
        throw new Error(
          progress +
            'Mục ' +
            (i + 1) +
            ' chưa rõ kết quả. Còn ' +
            (items.length - i - 1) +
            ' mục chưa chạy. Kiểm tra bảng trước khi chạy lại.',
        );
      }
      await reportProgress?.({
        written: i + 1,
        lastRow: rowNumber,
        pending: items.length - i - 1,
      });
      result = { operation, rowNumber };
    }
    out.push({ json: { ...items[i].json, [field]: result }, pairedItem: i });
  }
  return out;
}
