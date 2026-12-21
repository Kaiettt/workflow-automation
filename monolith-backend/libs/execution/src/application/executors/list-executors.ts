import type { ItemSource } from '../../domain/entities/run-state';
import { z } from 'zod';
import { NodeKeys } from '../../domain/constants/execution.constants';
import { Item, isPlainObject } from '../../domain/models/item';
import { IOnceExecutor } from '../../domain/entities/node-executor';

const field = z
  .string()
  .trim()
  .min(1)
  .refine(
    (s) =>
      !s.includes('.') &&
      !['__proto__', 'constructor', 'prototype'].includes(s),
  );
const path = z
  .string()
  .refine(
    (s) =>
      s.split('.').every((k) => field.safeParse(k).success && k === k.trim()),
    'Đường dẫn không hợp lệ',
  );
const split = z.object({
  fieldPath: path,
  outputField: field.default('line'),
  keepParent: z.boolean().default(true),
});
const keys = z.object({
  keyPaths: z.preprocess(
    (v) => (typeof v === 'string' ? v.split(',').map((k) => k.trim()) : v),
    z
      .array(path)
      .min(1)
      .refine((a) => new Set(a).size === a.length),
  ),
});
function valueAt(item: Item, p: string) {
  return p
    .split('.')
    .reduce<unknown>(
      (obj, k) =>
        isPlainObject(obj) && Object.prototype.hasOwnProperty.call(obj, k)
          ? obj[k]
          : undefined,
      item.json,
    );
}
function without(obj: Item['json'], parts: string[]): Item['json'] {
  const [first, ...rest] = parts;
  const copy = { ...obj };
  const child = obj[first];
  if (rest.length && isPlainObject(child)) copy[first] = without(child, rest);
  else delete copy[first];
  return copy;
}
type Split = z.infer<typeof split>;
export class SplitOutExecutor implements IOnceExecutor<Split> {
  readonly key = NodeKeys.SPLIT_OUT;
  readonly runMode = 'once';
  parseConfig(raw: unknown) {
    return split.parse(raw);
  }
  async execute({
    items,
    config: raw,
  }: {
    items: Item[];
    credential?: unknown;
    config: unknown;
  }): Promise<Item[]> {
    const config = await split.parseAsync(raw);
    const out: Item[] = [];
    let bytes = 0;
    const { fieldPath, outputField, keepParent } = config;
    for (const [i, item] of items.entries()) {
      const list = valueAt(item, fieldPath);
      if (!Array.isArray(list))
        throw new Error('Mục ' + (i + 1) + ': ' + fieldPath + ' phải là mảng');
      if (list.length + out.length > 10000)
        throw new Error('Vượt giới hạn 10.000 mục tại ' + fieldPath);
      const parent = keepParent ? without(item.json, fieldPath.split('.')) : {};
      if (Object.prototype.hasOwnProperty.call(parent, outputField))
        throw new Error('Mục ' + (i + 1) + ' đã có trường ' + outputField);
      for (const value of list as unknown[]) {
        const record = {
          json: { ...parent, [outputField]: value },
          pairedItem: i,
        };
        bytes += Buffer.byteLength(JSON.stringify(record)) + 1;
        if (bytes > 10485760) throw new Error('Dữ liệu sau tách vượt 10 MiB');
        out.push(record);
      }
    }
    return out;
  }
}
type Keys = z.infer<typeof keys>;
export class RemoveDuplicatesExecutor implements IOnceExecutor<Keys> {
  readonly key = NodeKeys.REMOVE_DUPLICATES;
  readonly runMode = 'once';
  parseConfig(raw: unknown) {
    return keys.parse(raw);
  }
  async execute({
    items,
    config: raw,
  }: {
    items: Item[];
    credential?: unknown;
    config: unknown;
  }): Promise<Item[]> {
    const config = await keys.parseAsync(raw);
    const seen = new Set<string>();
    return items.flatMap((item, i) => {
      const key = JSON.stringify(
        config.keyPaths.map((p) => {
          return keyValue(item, p, i);
        }),
      );
      if (seen.has(key)) return [];
      seen.add(key);
      return [{ json: item.json, pairedItem: i }];
    });
  }
}

function keyValue(item: Item, p: string, i: number): string | number | boolean {
  const v = valueAt(item, p);
  if (
    (typeof v === 'string' && v.trim()) ||
    (typeof v === 'number' && Number.isFinite(v)) ||
    typeof v === 'boolean'
  )
    return v;
  throw new Error('Mục ' + (i + 1) + ' có khóa không hợp lệ: ' + p);
}
const merge = z.object({
  leftKey: path,
  rightKey: path,
  mode: z.enum(['left', 'inner']).default('left'),
  outputField: field.default('customer'),
});
export class MergeByKeyExecutor implements IOnceExecutor<
  z.infer<typeof merge>
> {
  readonly key = NodeKeys.MERGE_BY_KEY;
  readonly runMode = 'once';
  parseConfig(raw: unknown) {
    return merge.parse(raw);
  }
  async execute({
    items,
    inputSources,
    config,
  }: {
    items: Item[];
    inputSources?: readonly ItemSource[];
    config: unknown;
  }): Promise<Item[]> {
    const { leftKey, rightKey, mode, outputField } =
      await merge.parseAsync(config);
    const lookup = new Map<string | number | boolean, number>();
    for (const [i, item] of items.entries()) {
      const port = inputSources?.[i]?.targetHandle;
      if (port === 'left') continue;
      if (port !== 'right')
        throw new Error('Không xác định được cổng vào của mục ' + (i + 1));
      const key = keyValue(item, rightKey, i);
      if (lookup.has(key))
        throw new Error(
          'Khóa bên Phải bị trùng tại mục ' + (i + 1) + ': ' + rightKey,
        );
      lookup.set(key, i);
    }
    const output: Item[] = [];
    let bytes = 0;
    for (const [i, item] of items.entries()) {
      if (inputSources?.[i]?.targetHandle !== 'left') continue;
      const j = lookup.get(keyValue(item, leftKey, i));
      if (Object.prototype.hasOwnProperty.call(item.json, outputField))
        throw new Error('Trường kết quả đã tồn tại: ' + outputField);
      if (j === undefined && mode === 'inner') continue;
      const source = j === undefined ? undefined : inputSources[j];
      const result: Item = {
        json: {
          ...item.json,
          [outputField]: j === undefined ? null : items[j].json,
        },
        pairedItem: i,
        ...(source
          ? { matchedSource: { nodeId: source.nodeId, index: source.index } }
          : {}),
      };
      bytes += Buffer.byteLength(JSON.stringify(result)) + 1;
      if (bytes > 10485760) throw new Error('Dữ liệu sau hợp nhất vượt 10 MiB');
      output.push(result);
    }
    return output;
  }
}
