import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { statusText } from '@/shared/ui/status-copy';
import type { ExecutionHistoryFilters, ExecutionStatus } from '../types/execution.types';

const statuses: ExecutionStatus[] = ['QUEUED', 'RUNNING', 'WAITING', 'SUCCESS', 'FAILED', 'CANCELLED'];

export function ExecutionHistoryFilterBar({ onApply }: { onApply: (filters?: ExecutionHistoryFilters) => void }) {
  const [error, setError] = useState<string>();

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const status = statuses.find((value) => fields.get('status') === value);
    const fromValue = String(fields.get('from') ?? '');
    const toValue = String(fields.get('to') ?? '');
    const from = fromValue ? new Date(fromValue) : undefined;
    const to = toValue ? new Date(toValue) : undefined;
    if ((from && !Number.isFinite(from.getTime())) || (to && !Number.isFinite(to.getTime())) || (from && to && from >= to)) {
      setError('Thời điểm kết thúc phải sau thời điểm bắt đầu.');
      return;
    }
    setError(undefined);
    onApply({ status, from: from?.toISOString(), to: to?.toISOString() });
  }

  return (
    <form
      aria-label="Lọc lịch sử chạy"
      onSubmit={apply}
      onReset={() => { setError(undefined); onApply(); }}
      className="space-y-2"
    >
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm">
          Trạng thái lượt chạy
          <select name="status" className="h-8 rounded-lg border border-input bg-background px-2 text-sm">
            <option value="">Tất cả</option>
            {statuses.map((status) => <option key={status} value={status}>{statusText(status)}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          Vào hàng đợi từ
          <Input type="datetime-local" name="from" />
        </label>
        <label className="grid gap-1 text-sm">
          Vào hàng đợi trước
          <Input type="datetime-local" name="to" />
        </label>
        <Button type="submit" size="sm">Áp dụng</Button>
        <Button type="reset" variant="outline" size="sm">Xóa bộ lọc</Button>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </form>
  );
}
