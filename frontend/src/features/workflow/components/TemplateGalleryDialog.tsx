import { ArrowRight, Loader2, Workflow } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { nodeCatalogText } from '@/shared/ui/node-catalog-copy';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { WORKFLOW_TEMPLATES, type WorkflowTemplate } from '../templates/catalog';

interface TemplateGalleryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (template: WorkflowTemplate) => void;
  busy?: boolean;
}

export function TemplateGalleryDialog({
  open,
  onOpenChange,
  onSelect,
  busy = false,
}: TemplateGalleryDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && busy) return;
        onOpenChange(next);
      }}
    >
      <DialogContent className="flex h-[min(88vh,850px)] w-[min(94vw,1120px)] flex-col gap-0 overflow-hidden p-0 sm:max-w-6xl">
        <DialogHeader className="shrink-0 border-b bg-muted/30 px-6 py-5 pr-12">
          <div className="mb-2 flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Workflow className="size-4" />
            </span>
            <Badge variant="secondary">{WORKFLOW_TEMPLATES.length} quy trình mẫu</Badge>
          </div>
          <DialogTitle className="text-xl">Bắt đầu từ mẫu</DialogTitle>
          <DialogDescription className="max-w-2xl text-sm">
            Chọn quy trình, kết nối tài khoản và điều chỉnh cấu hình trước khi phát hành.
          </DialogDescription>
        </DialogHeader>

        <div className="grid min-h-0 flex-1 auto-rows-max gap-4 overflow-y-auto p-5 sm:grid-cols-2 sm:p-6">
          {WORKFLOW_TEMPLATES.map((template, index) => (
            <TemplateCard
              key={template.id}
              template={template}
              index={index}
              busy={busy}
              onSelect={onSelect}
            />
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface TemplateCardProps {
  template: WorkflowTemplate;
  index: number;
  busy: boolean;
  onSelect: (template: WorkflowTemplate) => void;
}

function TemplateCard({ template, index, busy, onSelect }: TemplateCardProps) {
  return (
    <Card className="group min-w-0 overflow-hidden border-border/80 p-0 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md">
      <div className="grid min-h-[300px] grid-rows-[auto_1fr_auto]">
        <div className="flex min-h-36 flex-col justify-between bg-gradient-to-br from-muted/80 via-muted/40 to-background p-4">
          <div className="flex items-start justify-between gap-3">
            <span className="flex size-8 items-center justify-center rounded-lg border bg-background/80 text-xs font-semibold text-muted-foreground shadow-xs">
              {String(index + 1).padStart(2, '0')}
            </span>
            <div className="flex flex-wrap justify-end gap-1.5">
              {template.tags.map((tag) => (
                <Badge key={tag} variant="outline" className="bg-background/70 text-[10px] font-medium">
                  {tag}
                </Badge>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 pt-5" aria-label="Các bước trong quy trình">
            {template.nodes.map((node, nodeIndex) => (
              <div key={node.id} className="flex min-w-0 items-center gap-1.5">
                <span className="max-w-40 truncate rounded-md border bg-background/90 px-2 py-1 text-[10px] font-medium text-foreground shadow-xs">
                  {nodeCatalogText(String(node.data.name))}
                </span>
                {nodeIndex < template.nodes.length - 1 && (
                  <ArrowRight className="size-3 shrink-0 text-muted-foreground/70" aria-hidden="true" />
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="p-4 pb-2">
          <h3 className="font-semibold tracking-tight">{template.title}</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            {template.description}
          </p>
        </div>
        <div className="flex items-center justify-between gap-3 border-t bg-muted/20 px-4 py-3">
          <span className="text-xs text-muted-foreground">
            {template.nodes.length} bước · {template.edges.length} kết nối
          </span>
          <Button
            disabled={busy}
            aria-label={`${busy ? 'Đang thêm' : 'Dùng mẫu'} ${template.title}`}
            onClick={() => onSelect(template)}
            size="sm"
            className="gap-2"
          >
            {busy && <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />}
            {busy ? 'Đang thêm…' : 'Dùng mẫu'}
            {!busy && <ArrowRight className="size-3.5" />}
          </Button>
        </div>
      </div>
    </Card>
  );
}
