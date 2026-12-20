export type CronPresetKind =
  | 'every_minute'
  | 'hourly'
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'custom';

export type CronPresetState =
  | { preset: 'every_minute' }
  | { preset: 'hourly'; minute: number }
  | { preset: 'daily'; hour: number; minute: number }
  | { preset: 'weekly'; hour: number; minute: number; weekdays: number[] }
  | { preset: 'monthly'; hour: number; minute: number; dayOfMonth: number }
  | { preset: 'custom'; raw: string };

export interface CronNextRun {
  iso: string;
  localFormatted: string;
  utcFormatted: string;
}

export const WEEKDAY_OPTIONS: Array<{ value: number; label: string }> = [
  { value: 1, label: 'Thứ Hai' },
  { value: 2, label: 'Thứ Ba' },
  { value: 3, label: 'Thứ Tư' },
  { value: 4, label: 'Thứ Năm' },
  { value: 5, label: 'Thứ Sáu' },
  { value: 6, label: 'Thứ Bảy' },
  { value: 0, label: 'Chủ nhật' },
];

const WEEKDAY_NAMES = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'] as const;

function parseIntStrict(token: string, min: number, max: number): number | null {
  if (!/^\d+$/.test(token)) return null;
  const value = Number(token);
  return value >= min && value <= max ? value : null;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function parseCronToPreset(expr: string): CronPresetState {
  const trimmed = expr.trim();
  const parts = trimmed.split(/\s+/);
  if (parts.length !== 5) {
    return { preset: 'custom', raw: expr };
  }
  const [minPart, hourPart, domPart, monthPart, dowPart] = parts;

  if (
    minPart === '*' &&
    hourPart === '*' &&
    domPart === '*' &&
    monthPart === '*' &&
    dowPart === '*'
  ) {
    return { preset: 'every_minute' };
  }

  const minute = parseIntStrict(minPart, 0, 59);
  if (minute !== null && hourPart === '*' && domPart === '*' && monthPart === '*' && dowPart === '*') {
    return { preset: 'hourly', minute };
  }

  const hour = parseIntStrict(hourPart, 0, 23);
  if (minute !== null && hour !== null && monthPart === '*') {
    if (domPart === '*' && dowPart === '*') {
      return { preset: 'daily', hour, minute };
    }

    if (domPart === '*' && /^[\d,]+$/.test(dowPart)) {
      const days = dowPart
        .split(',')
        .map((d) => parseIntStrict(d, 0, 7))
        .filter((d): d is number => d !== null)
        .map((d) => (d === 7 ? 0 : d));
      if (days.length > 0 && days.length === dowPart.split(',').length) {
        const unique = Array.from(new Set(days)).sort((a, b) => a - b);
        return { preset: 'weekly', hour, minute, weekdays: unique };
      }
    }

    const dayOfMonth = parseIntStrict(domPart, 1, 31);
    if (dayOfMonth !== null && dowPart === '*') {
      return { preset: 'monthly', hour, minute, dayOfMonth };
    }
  }

  return { preset: 'custom', raw: expr };
}

export function buildCronFromPreset(state: CronPresetState): string {
  switch (state.preset) {
    case 'every_minute':
      return '* * * * *';
    case 'hourly':
      return `${state.minute} * * * *`;
    case 'daily':
      return `${state.minute} ${state.hour} * * *`;
    case 'weekly': {
      const days = state.weekdays.length > 0 ? state.weekdays.join(',') : '1';
      return `${state.minute} ${state.hour} * * ${days}`;
    }
    case 'monthly':
      return `${state.minute} ${state.hour} ${state.dayOfMonth} * *`;
    case 'custom':
      return state.raw;
  }
}

export function describeCron(expr: string): string {
  const parsed = parseCronFields(expr);
  if (!parsed) return 'Biểu thức cron không hợp lệ';

  const state = parseCronToPreset(expr);
  switch (state.preset) {
    case 'every_minute':
      return 'Mỗi phút';
    case 'hourly':
      return `Mỗi giờ vào phút ${pad2(state.minute)}`;
    case 'daily':
      return `Hằng ngày lúc ${pad2(state.hour)}:${pad2(state.minute)}`;
    case 'weekly': {
      const labels = state.weekdays.map((d) => WEEKDAY_NAMES[d]).join(', ');
      return `Mỗi ${labels} lúc ${pad2(state.hour)}:${pad2(state.minute)}`;
    }
    case 'monthly':
      return `Hằng tháng vào ngày ${state.dayOfMonth} lúc ${pad2(state.hour)}:${pad2(state.minute)}`;
    case 'custom':
      return `Lịch cron tùy chỉnh (${expr.trim()})`;
  }
}

interface CronFieldMatcher {
  minutes: Set<number>;
  hours: Set<number>;
  daysOfMonth: Set<number>;
  months: Set<number>;
  daysOfWeek: Set<number>;
  domWildcard: boolean;
  dowWildcard: boolean;
}

function parseCronField(
  token: string,
  min: number,
  max: number,
  normalize?: (n: number) => number,
): Set<number> | null {
  const result = new Set<number>();
  const segments = token.split(',');

  for (const segment of segments) {
    if (!segment) return null;
    const [rangePart, stepPart] = segment.split('/');
    if (segment.split('/').length > 2) return null;

    let step = 1;
    if (stepPart !== undefined) {
      const parsedStep = parseIntStrict(stepPart, 1, max);
      if (parsedStep === null) return null;
      step = parsedStep;
    }

    let start: number;
    let end: number;
    if (rangePart === '*') {
      start = min;
      end = max;
    } else if (rangePart.includes('-')) {
      const bounds = rangePart.split('-');
      if (bounds.length !== 2) return null;
      const lo = parseIntStrict(bounds[0], min, max);
      const hi = parseIntStrict(bounds[1], min, max);
      if (lo === null || hi === null || lo > hi) return null;
      start = lo;
      end = hi;
    } else {
      const single = parseIntStrict(rangePart, min, max);
      if (single === null) return null;
      start = single;
      end = stepPart !== undefined ? max : single;
    }

    for (let v = start; v <= end; v += step) {
      result.add(normalize ? normalize(v) : v);
    }
  }

  return result.size > 0 ? result : null;
}

export function parseCronFields(expr: string): CronFieldMatcher | null {
  const parts = expr.trim().split(/\s+/);
  if (parts.length !== 5) return null;

  const minutes = parseCronField(parts[0], 0, 59);
  const hours = parseCronField(parts[1], 0, 23);
  const daysOfMonth = parseCronField(parts[2], 1, 31);
  const months = parseCronField(parts[3], 1, 12);
  const daysOfWeek = parseCronField(parts[4], 0, 7, (n) => (n === 7 ? 0 : n));

  if (!minutes || !hours || !daysOfMonth || !months || !daysOfWeek) {
    return null;
  }

  return {
    minutes,
    hours,
    daysOfMonth,
    months,
    daysOfWeek,
    domWildcard: parts[2] === '*',
    dowWildcard: parts[4] === '*',
  };
}

function getZonedParts(date: Date, formatter: Intl.DateTimeFormat) {
  const parts = formatter.formatToParts(date);
  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== 'literal') map[part.type] = part.value;
  }
  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return {
    month: Number(map.month),
    day: Number(map.day),
    hour: Number(map.hour) % 24,
    minute: Number(map.minute),
    weekday: weekdayMap[map.weekday] ?? 0,
  };
}

export function isValidTimezone(timezone: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

export function getNextCronRun(
  expr: string,
  timezone: string,
  now: Date = new Date(),
): CronNextRun | null {
  const matcher = parseCronFields(expr);
  if (!matcher || !timezone || !isValidTimezone(timezone)) {
    return null;
  }

  const partsFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    weekday: 'short',
    hour12: false,
  });

  // Start at the next whole minute after `now`.
  let cursorMs = Math.floor(now.getTime() / 60_000) * 60_000 + 60_000;
  const maxMs = cursorMs + 366 * 24 * 60 * 60_000;

  while (cursorMs <= maxMs) {
    const candidate = new Date(cursorMs);
    const z = getZonedParts(candidate, partsFormatter);

    if (!matcher.months.has(z.month)) {
      cursorMs += 24 * 60 * 60_000;
      continue;
    }

    const domMatch = matcher.daysOfMonth.has(z.day);
    const dowMatch = matcher.daysOfWeek.has(z.weekday);
    const dayMatches =
      matcher.domWildcard && matcher.dowWildcard
        ? true
        : matcher.domWildcard
          ? dowMatch
          : matcher.dowWildcard
            ? domMatch
            : domMatch || dowMatch;

    if (!dayMatches) {
      // Jump closer to next day (24h, or 1h if near midnight)
      cursorMs += 60 * 60_000;
      continue;
    }

    if (!matcher.hours.has(z.hour)) {
      cursorMs += 60 * 60_000;
      continue;
    }

    if (!matcher.minutes.has(z.minute)) {
      cursorMs += 60_000;
      continue;
    }

    const displayOpts: Intl.DateTimeFormatOptions = {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    };
    return {
      iso: candidate.toISOString(),
      localFormatted: new Intl.DateTimeFormat('vi-VN', {
        ...displayOpts,
        timeZone: timezone,
      }).format(candidate),
      utcFormatted: new Intl.DateTimeFormat('vi-VN', {
        ...displayOpts,
        timeZone: 'UTC',
      }).format(candidate),
    };
  }

  return null;
}

export function getBrowserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

const FALLBACK_TIMEZONES = [
  'UTC',
  'Asia/Ho_Chi_Minh',
  'Asia/Bangkok',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Asia/Seoul',
  'Europe/London',
  'Europe/Paris',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'Australia/Sydney',
];

export function getSupportedTimezones(): string[] {
  const intlWithSupported = Intl as typeof Intl & {
    supportedValuesOf?: (key: string) => string[];
  };
  if (typeof intlWithSupported.supportedValuesOf === 'function') {
    const list = intlWithSupported.supportedValuesOf('timeZone');
    return list.includes('UTC') ? list : ['UTC', ...list];
  }
  return FALLBACK_TIMEZONES;
}
