import { BadRequestException } from '@nestjs/common';
import type { DashboardFilter } from '@app/admin/application/ports/admin-read.port';

const DAY_MS = 86_400_000;
const MAX_QUERY_OFFSET = 2_147_483_647;
export function adminListRange(query: {
  page: number;
  pageSize: number;
  from?: string;
  to?: string;
}) {
  const offset = (query.page - 1) * query.pageSize;
  if (!Number.isSafeInteger(offset) || offset > MAX_QUERY_OFFSET)
    throw new BadRequestException('Requested page is too large');
  const to = query.to ? new Date(query.to) : new Date();
  const from = query.from
    ? new Date(query.from)
    : new Date(to.getTime() - 7 * DAY_MS);
  if (
    !Number.isFinite(from.getTime()) ||
    !Number.isFinite(to.getTime()) ||
    from >= to ||
    to.getTime() - from.getTime() > 90 * DAY_MS
  )
    throw new BadRequestException('Select a valid range of up to 90 days');
  return { from, to };
}

export function dashboardFilter(query: {
  from?: string;
  to?: string;
  timezone: string;
}): DashboardFilter {
  const to = query.to ? new Date(query.to) : new Date();
  const from = query.from
    ? new Date(query.from)
    : new Date(to.getTime() - 7 * DAY_MS);
  if (from >= to || to.getTime() - from.getTime() > 90 * DAY_MS) {
    throw new BadRequestException('Select a valid range of up to 90 days');
  }
  try {
    new Intl.DateTimeFormat('en', { timeZone: query.timezone });
  } catch {
    throw new BadRequestException('Invalid timezone');
  }
  return { from, to, timezone: query.timezone };
}

export function parseOptionalBoolean(
  value: string | undefined,
): boolean | undefined {
  return value === undefined ? undefined : value === 'true';
}

export function validateBillingRange(
  from: Date | undefined,
  to: Date | undefined,
  required: boolean,
): void {
  if ((!from || !to) && required)
    throw new BadRequestException('Both date bounds are required');
  if (
    from &&
    to &&
    (from >= to || to.getTime() - from.getTime() > 366 * 86400000)
  ) {
    throw new BadRequestException(
      'Select a valid date range of up to 366 days',
    );
  }
}
