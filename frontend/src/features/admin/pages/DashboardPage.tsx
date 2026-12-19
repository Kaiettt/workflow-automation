import { useState } from 'react';
import { Activity, CircleCheck, RefreshCw, UsersRound, Workflow } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { AdminPageHeader } from '@/features/admin/components/AdminPageHeader';
import { MetricCard } from '@/features/admin/components/MetricCard';
import { QueryFeedback } from '@/features/admin/components/QueryFeedback';
import { DashboardRangeFilter } from '@/features/admin/components/dashboard/DashboardRangeFilter';
import { ExecutionErrors, ExecutionStatus, ExecutionTrend } from '@/features/admin/components/dashboard/ExecutionPanels';
import { useDashboard } from '@/features/admin/hooks/useAdmin';
import type { DashboardFilter } from '@/features/admin/types/admin.types';

export function DashboardPage() {
  const [rollingDays, setRollingDays] = useState<number | undefined>(7);
  const [filter, setFilter] = useState<DashboardFilter>(() => {
    const to = new Date();
    return { from: new Date(to.getTime() - 7 * 86_400_000).toISOString(), to: to.toISOString(), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone };
  });
  const dashboard = useDashboard(filter, rollingDays);
  const data = dashboard.data;

  return (
    <>
      <AdminPageHeader title="Tổng quan nền tảng" description="Theo dõi mức sử dụng, hiệu suất thực thi và quyền truy cập tài khoản." actions={
        <Button variant="outline" className="h-9 gap-2 text-xs" onClick={() => void dashboard.refetch()} disabled={dashboard.isFetching}>
          <RefreshCw className={dashboard.isFetching ? 'size-3.5 animate-spin' : 'size-3.5'} />Tải lại
        </Button>
      } />
      <div className="space-y-3">
        <DashboardRangeFilter filter={data ? { from: data.from, to: data.to, timezone: data.timezone } : filter} rollingDays={rollingDays} updatedAt={data?.updatedAt} onPreset={(days) => {
          const to = new Date();
          setFilter({ ...filter, from: new Date(to.getTime() - days * 86_400_000).toISOString(), to: to.toISOString() });
          setRollingDays(days);
        }} onApply={(range) => { setFilter(range); setRollingDays(undefined); }} />
        <p className="text-xs leading-relaxed text-muted-foreground">Tài khoản và quy trình hiển thị tổng số hiện tại. Khoảng thời gian đã chọn áp dụng cho các lượt chạy.</p>
      </div>
      <QueryFeedback pending={dashboard.isPending} error={dashboard.isError} loadingText="Đang tải số liệu nền tảng…" errorText="Không tải được bảng tổng quan. Vui lòng thử lại." onRetry={() => void dashboard.refetch()} />
      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <MetricCard title="Tổng số tài khoản" value={data.users.total} icon={UsersRound} detail={`${data.users.clientsActive} người dùng hoạt động · ${data.users.clientsInactive} người dùng bị khóa · ${data.users.adminsActive} ${data.users.adminsActive === 1 ? 'Admin' : 'Admins'} hoạt động`} />
            <MetricCard title="Tổng số quy trình" value={data.workflows.total} icon={Workflow} detail={`${data.workflows.active} đang bật · ${data.workflows.DRAFT} bản nháp · ${data.workflows.PUBLISHED} đã phát hành · ${data.workflows.ARCHIVED} đã lưu trữ`} />
            <MetricCard title="Tổng số lượt chạy" value={Object.values(data.executions).reduce((sum, count) => sum + count, 0)} icon={Activity} detail="Across the selected date range" />
            <MetricCard title="Tỷ lệ thành công" value={data.successRate === null ? 'Chưa có dữ liệu' : `${data.successRate.toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`} icon={CircleCheck} detail="Thành công / (thành công + thất bại)" />
          </div>
          <div className="grid items-stretch gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(260px,1fr)]">
            <ExecutionTrend data={data} />
            <ExecutionStatus data={data} />
          </div>
          <ExecutionErrors data={data} />
        </>
      )}
    </>
  );
}
