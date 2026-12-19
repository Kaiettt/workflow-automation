import { z } from 'zod';
export const WAIT_KEY = 'control.wait';
const duration = z.object({
  mode: z.literal('duration').optional(),
  durationSeconds: z.number().int().min(1).max(2592000),
  until: z.never().optional(),
});
const absolute = z.object({
  mode: z.literal('until').optional(),
  until: z
    .string()
    .datetime({ offset: true })
    .refine((s) => Number.isFinite(Date.parse(s))),
  durationSeconds: z.never().optional(),
});
const schema = z.union([duration, absolute]);
export function parseWait(raw: unknown) {
  const result = schema.safeParse(raw);
  if (!result.success)
    throw new Error(
      'Chọn thời lượng từ 1 đến 2.592.000 giây hoặc một mốc ISO 8601 có múi giờ.',
    );
  return result.data;
}
export function wakeTime(raw: unknown, now: number) {
  const config = parseWait(raw);
  return new Date(
    config.until !== undefined
      ? Date.parse(config.until)
      : now + config.durationSeconds * 1000,
  );
}
