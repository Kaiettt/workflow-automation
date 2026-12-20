import type { ChartConfig } from '@/components/ui/chart';
import type { Dashboard } from '@/features/admin/types/admin.types';

export const executionChartConfig = {
  SUCCESS: { label: 'Thành công', color: 'var(--primary)' },
  FAILED: { label: 'Thất bại', color: 'var(--destructive)' },
  CANCELLED: { label: 'Đã hủy', color: 'var(--muted-foreground)' },
  RUNNING: { label: 'Đang chạy', color: '#3b82f6' },
  WAITING: { label: 'Đang chờ', color: '#a855f7' },
  QUEUED: { label: 'Đang xếp hàng', color: '#f59e0b' },
} satisfies ChartConfig;

interface ExecutionTrendPoint {
  day: string;
  SUCCESS: number;
  FAILED: number;
  CANCELLED: number;
  RUNNING: number;
  WAITING: number;
  QUEUED: number;
}

function isExecutionStatus(status: string): status is keyof typeof executionChartConfig {
  return Object.hasOwn(executionChartConfig, status);
}

export function executionTrendPoints(trend: Dashboard['trend']) {
  const rows = new Map<string, ExecutionTrendPoint>();
  for (const row of trend) {
    const point = rows.get(row.day) ?? { day: row.day, SUCCESS: 0, FAILED: 0, CANCELLED: 0, RUNNING: 0, WAITING: 0, QUEUED: 0 };
    if (isExecutionStatus(row.status)) point[row.status] += row.count;
    rows.set(row.day, point);
  }
  return [...rows.values()].sort((left, right) => left.day.localeCompare(right.day));
}

export function formatChartDay(day: string) {
  return new Date(`${day.slice(0, 10)}T00:00:00Z`).toLocaleDateString('vi-VN', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}
