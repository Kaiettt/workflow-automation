import { Zap } from 'lucide-react';
import { useActivation, useNodeWebhooks } from '../hooks/useWorkflowTriggers';

interface EventTriggerInfoProps {
  workflowId: string;
  versionId: string;
  triggerName: string;
}

// Shown instead of the Run button: a version with an event trigger runs by
// itself while the workflow is Active, and only the current version does.
export function EventTriggerInfo({ workflowId, versionId, triggerName }: EventTriggerInfoProps) {
  const { data: state, isLoading, isError } = useActivation(workflowId);
  const { data: webhooks = [] } = useNodeWebhooks(workflowId);
  const listening = !isError && state?.active && state.versionId === versionId;
  const urls = webhooks.filter((webhook) => webhook.scope === 'node' && webhook.url);

  return (
    <div className="w-full max-w-md space-y-2 rounded-xl border border-border bg-muted/40 p-4">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <Zap className="size-4 text-primary" />
        Tự động chạy khi “{triggerName}” nhận được sự kiện
      </div>
      <p role={isError ? 'alert' : undefined} className="text-xs text-muted-foreground">
        {isError ? 'Không tải được trạng thái kích hoạt.' : isLoading
          ? 'Đang tải…'
          : listening
            ? 'Phiên bản này đang lắng nghe sự kiện khi quy trình được bật.'
            : state?.active
              ? 'Một phiên bản khác đang hoạt động, nên phiên bản này sẽ không nhận sự kiện.'
              : 'Quy trình đang tắt. Hãy bật quy trình trong trình thiết kế để bắt đầu nhận sự kiện.'}
      </p>
      {listening &&
        urls.map((webhook) => (
          <code key={webhook.nodeId} className="block truncate rounded bg-muted px-2 py-1 font-mono text-[11px]">
            {webhook.url}
          </code>
        ))}
    </div>
  );
}
