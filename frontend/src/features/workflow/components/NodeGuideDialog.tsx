import { ArrowRight, BookOpen, Lightbulb } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { getNodeGuide } from '../utils/node-guides';

interface NodeGuideDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  nodeKey: string;
  displayName: string;
  description?: string;
}

export function NodeGuideDialog({
  open,
  onOpenChange,
  nodeKey,
  displayName,
  description,
}: NodeGuideDialogProps) {
  const guide = getNodeGuide(nodeKey, displayName, description);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-2xl max-h-[85vh] overflow-y-auto overflow-x-hidden">
        <DialogHeader className="min-w-0 pr-6">
          <DialogTitle className="flex items-center gap-2 text-base">
            <BookOpen className="h-4 w-4 text-primary shrink-0" />
            <span className="break-words">Hướng dẫn: {displayName}</span>
          </DialogTitle>
          <DialogDescription className="break-words">{guide.summary}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-2 min-w-0">
          <div className="space-y-3 min-w-0">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Ví dụ thực tế
            </h3>
            {guide.examples.map((example) => (
              <div
                key={example.title}
                className="rounded-md border border-gray-200 bg-gray-50/70 p-3 space-y-2.5 min-w-0"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-900 break-words">{example.title}</p>
                  <p className="text-xs text-muted-foreground mt-0.5 break-all sm:break-words">
                    {example.situation}
                  </p>
                </div>

                {example.inputHint && (
                  <div className="rounded bg-white border border-gray-200 px-2.5 py-1.5 text-xs text-gray-700 break-words">
                    <span className="font-medium text-gray-900">Đầu vào: </span>
                    {example.inputHint}
                  </div>
                )}

                <div className="space-y-1 min-w-0">
                  <p className="text-[11px] font-medium text-gray-700">Điền vào cấu hình bước:</p>
                  <div className="rounded bg-white border border-gray-200 divide-y divide-gray-100 min-w-0">
                    {example.fillIn.map((item) => (
                      <div key={item.field} className="flex flex-col sm:flex-row sm:items-start gap-0.5 sm:gap-2 px-2.5 py-1.5 text-xs min-w-0">
                        <span className="font-medium text-gray-900 shrink-0">{item.field}:</span>
                        <span className="text-gray-700 break-all sm:break-words min-w-0">{item.value}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex items-start gap-1.5 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded px-2.5 py-1.5 min-w-0">
                  <ArrowRight className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span className="break-words min-w-0">
                    <strong className="font-medium">Kết quả: </strong>
                    {example.result}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {guide.tips && guide.tips.length > 0 && (
            <div className="rounded-md border border-amber-200 bg-amber-50/70 p-3 space-y-1.5 min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                <Lightbulb className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                Lưu ý nhanh
              </div>
              <ul className="list-disc pl-4 space-y-1 text-xs text-amber-900 break-words">
                {guide.tips.map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
