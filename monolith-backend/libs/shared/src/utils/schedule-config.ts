import { parseExpression } from 'cron-parser';

export type ScheduleMode = 'interval' | 'cron';
export type ScheduleIntervalUnit = 'minutes' | 'hours' | 'days';

export interface ParsedScheduleConfig {
  mode: ScheduleMode;
  timezone: string;
  everyMs?: number;
  cronExpression?: string;
}

export interface ScheduleValidationError {
  code:
    | 'INVALID_SCHEDULE_CONFIG'
    | 'INVALID_SCHEDULE_INTERVAL'
    | 'INVALID_CRON_EXPRESSION'
    | 'INVALID_TIMEZONE';
  field: string;
  message: string;
}

export type ScheduleConfigParseResult =
  | { ok: true; value: ParsedScheduleConfig }
  | { ok: false; errors: ScheduleValidationError[] };

const MIN_INTERVAL_MS = 60_000;

const UNIT_TO_MS: Record<ScheduleIntervalUnit, number> = {
  minutes: 60_000,
  hours: 3_600_000,
  days: 86_400_000,
};

function isValidIanaTimezone(timezone: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

export function parseScheduleConfig(
  config: Record<string, unknown>,
): ScheduleConfigParseResult {
  const errors: ScheduleValidationError[] = [];
  const rawMode = config.mode ?? 'interval';

  if (rawMode !== 'interval' && rawMode !== 'cron') {
    return {
      ok: false,
      errors: [
        {
          code: 'INVALID_SCHEDULE_CONFIG',
          field: 'mode',
          message: 'Schedule mode must be either "interval" or "cron".',
        },
      ],
    };
  }

  if (rawMode === 'interval') {
    const rawValue = config.intervalValue;
    const intervalValue =
      typeof rawValue === 'number'
        ? rawValue
        : typeof rawValue === 'string' && rawValue.trim().length > 0
          ? Number(rawValue)
          : NaN;

    const rawUnit = config.intervalUnit ?? 'minutes';
    const isValidUnit =
      rawUnit === 'minutes' || rawUnit === 'hours' || rawUnit === 'days';

    if (!isValidUnit) {
      errors.push({
        code: 'INVALID_SCHEDULE_CONFIG',
        field: 'intervalUnit',
        message: 'Interval unit must be one of "minutes", "hours", or "days".',
      });
    }

    if (!Number.isFinite(intervalValue) || intervalValue < 1) {
      errors.push({
        code: 'INVALID_SCHEDULE_INTERVAL',
        field: 'intervalValue',
        message: 'Schedule interval must be at least 1 minute.',
      });
    } else if (isValidUnit) {
      const everyMs = Math.round(intervalValue * UNIT_TO_MS[rawUnit]);
      if (everyMs < MIN_INTERVAL_MS) {
        errors.push({
          code: 'INVALID_SCHEDULE_INTERVAL',
          field: 'intervalValue',
          message: 'Schedule interval must be at least 1 minute.',
        });
      } else if (errors.length === 0) {
        return {
          ok: true,
          value: {
            mode: 'interval',
            timezone: 'UTC',
            everyMs,
          },
        };
      }
    }

    return { ok: false, errors };
  }

  // Cron mode
  const rawTz =
    typeof config.timezone === 'string' && config.timezone.trim().length > 0
      ? config.timezone.trim()
      : 'UTC';

  const validTz = isValidIanaTimezone(rawTz);
  if (!validTz) {
    errors.push({
      code: 'INVALID_TIMEZONE',
      field: 'timezone',
      message: `Invalid IANA timezone "${rawTz}".`,
    });
  }

  const rawCron =
    typeof config.cronExpression === 'string'
      ? config.cronExpression.trim()
      : '';
  const parts = rawCron.length > 0 ? rawCron.split(/\s+/) : [];

  if (parts.length !== 5) {
    errors.push({
      code: 'INVALID_CRON_EXPRESSION',
      field: 'cronExpression',
      message:
        'Cron expression must be a valid 5-field expression (minute hour day month weekday).',
    });
  } else {
    try {
      parseExpression(rawCron, { tz: validTz ? rawTz : 'UTC' });
    } catch (err) {
      const detail = err instanceof Error ? err.message : 'Invalid syntax';
      errors.push({
        code: 'INVALID_CRON_EXPRESSION',
        field: 'cronExpression',
        message: `Invalid cron expression: ${detail}`,
      });
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      mode: 'cron',
      timezone: rawTz,
      cronExpression: rawCron,
    },
  };
}
