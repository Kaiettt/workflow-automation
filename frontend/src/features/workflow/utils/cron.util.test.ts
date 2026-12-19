import { describe, expect, it } from 'vitest';
import {
  buildCronFromPreset,
  describeCron,
  getNextCronRun,
  parseCronToPreset,
} from './cron.util';

describe('cron.util', () => {
  it('parses standard presets and round-trips them', () => {
    expect(parseCronToPreset('* * * * *')).toEqual({ preset: 'every_minute' });
    expect(buildCronFromPreset({ preset: 'every_minute' })).toBe('* * * * *');

    expect(parseCronToPreset('15 * * * *')).toEqual({ preset: 'hourly', minute: 15 });
    expect(buildCronFromPreset({ preset: 'hourly', minute: 15 })).toBe('15 * * * *');

    expect(parseCronToPreset('10 16 * * *')).toEqual({
      preset: 'daily',
      hour: 16,
      minute: 10,
    });
    expect(buildCronFromPreset({ preset: 'daily', hour: 16, minute: 10 })).toBe('10 16 * * *');

    expect(parseCronToPreset('0 9 * * 1,3,5')).toEqual({
      preset: 'weekly',
      hour: 9,
      minute: 0,
      weekdays: [1, 3, 5],
    });
    expect(
      buildCronFromPreset({
        preset: 'weekly',
        hour: 9,
        minute: 0,
        weekdays: [1, 3, 5],
      }),
    ).toBe('0 9 * * 1,3,5');

    expect(parseCronToPreset('30 8 1 * *')).toEqual({
      preset: 'monthly',
      hour: 8,
      minute: 30,
      dayOfMonth: 1,
    });
    expect(
      buildCronFromPreset({
        preset: 'monthly',
        hour: 8,
        minute: 30,
        dayOfMonth: 1,
      }),
    ).toBe('30 8 1 * *');

    expect(parseCronToPreset('*/5 9-17 * * 1-5')).toEqual({
      preset: 'custom',
      raw: '*/5 9-17 * * 1-5',
    });
  });

  it('produces human-readable summaries', () => {
    expect(describeCron('* * * * *')).toBe('Mỗi phút');
    expect(describeCron('15 * * * *')).toBe('Mỗi giờ vào phút 15');
    expect(describeCron('10 16 * * *')).toBe('Hằng ngày lúc 16:10');
    expect(describeCron('0 9 * * 1,5')).toBe('Mỗi Thứ Hai, Thứ Sáu lúc 09:00');
    expect(describeCron('bad')).toBe('Biểu thức cron không hợp lệ');
  });

  it('computes the next run timestamp in the given IANA timezone and UTC', () => {
    // 2026-12-12T09:05:00Z = 16:05:00 Asia/Ho_Chi_Minh
    const now = new Date('2026-12-12T09:05:00.000Z');
    const next = getNextCronRun('10 16 * * *', 'Asia/Ho_Chi_Minh', now);
    expect(next).not.toBeNull();
    expect(next?.iso).toBe('2026-12-12T09:10:00.000Z');
  });

  it('returns null for invalid cron expressions or invalid timezones', () => {
    expect(getNextCronRun('not-a-cron', 'UTC')).toBeNull();
    expect(getNextCronRun('* * * * *', 'Mars/Phobos')).toBeNull();
  });
});
