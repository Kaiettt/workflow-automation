import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { executionService } from '../../services/execution.service';
import { executionDetailQueryKey } from '../../utils/execution-cache.util';
import type { ExecutionResult } from '../../types/execution.types';

export function WaitingExecution({ execution }: { execution: ExecutionResult }) {
  const client = useQueryClient();
  const cancel = useMutation({
    mutationFn: (id: string) => executionService.cancelWait(id),
    onSettled: async (_, __, id) => {
      await client.invalidateQueries({ queryKey: executionDetailQueryKey(id) });
      await client.invalidateQueries({ queryKey: ['execution-history'] });
    },
  });
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
      <p role="status">
        Đang chờ
        {execution.wakeAt && <> · Tiếp tục lúc <time dateTime={execution.wakeAt}>
          {new Date(execution.wakeAt).toLocaleString('vi-VN', { timeZoneName: 'short' })}
        </time></>}
      </p>
      <Button variant="outline" size="sm" disabled={cancel.isPending} onClick={() => cancel.mutate(execution.id)}>
        {cancel.isPending ? 'Đang hủy…' : 'Hủy lượt chạy'}
      </Button>
      {cancel.isError && <p role="alert">Không hủy được. Hãy kiểm tra trạng thái mới nhất.</p>}
    </div>
  );
}
