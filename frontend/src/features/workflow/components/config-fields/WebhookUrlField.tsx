import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useNodeWebhooks } from '../../hooks/useWorkflowTriggers';
import { triggerService } from '../../services/trigger.service';
import { FieldShell } from './FieldShell';

interface WebhookUrlFieldProps {
  workflowId: string;
  nodeId: string;
}

// Read-only URL of a webhook trigger node; it exists as soon as the node is
// saved in the draft and stays the same across publishes.
export function WebhookUrlField({ workflowId, nodeId }: WebhookUrlFieldProps) {
  const { data: webhooks, isLoading, isError, refetch } = useNodeWebhooks(workflowId, nodeId);
  const [copied, setCopied] = useState(false);
  const url = triggerService.findForNode(webhooks, nodeId)?.url ?? null;

  const copy = () => {
    if (!url) return;
    navigator.clipboard
      .writeText(url)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => undefined);
  };

  const hint = url
    ? 'Nhận yêu cầu POST khi quy trình được bật hoặc đang lắng nghe sự kiện thử nghiệm.'
    : isLoading
      ? 'Đang tải…'
      : 'URL sẽ xuất hiện sau khi lưu bản nháp.';

  return (
    <FieldShell id="webhook-url" label="URL webhook">
      <div className="flex gap-2">
        <Input
          id="webhook-url"
          readOnly
          value={url ?? ''}
          placeholder={isError ? 'Không có URL để hiển thị' : isLoading ? 'Đang tải…' : 'Đang lưu…'}
          className="font-mono text-xs"
          onFocus={(e) => e.target.select()}
        />
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={copy}
          disabled={!url}
          aria-label="Sao chép URL webhook"
        >
          {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
        </Button>
      </div>
      {isError ? (
        <div className="flex flex-wrap items-center gap-2">
          <p role="alert" className="text-xs text-destructive">Không tải được URL webhook.</p>
          <Button type="button" variant="link" size="sm" onClick={() => void refetch()}>Thử lại</Button>
        </div>
      ) : <p className="text-[11px] text-muted-foreground">{hint}</p>}
    </FieldShell>
  );
}
