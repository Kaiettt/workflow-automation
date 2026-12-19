import { Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import type { WorkflowTemplate } from '../../templates/catalog';

interface TemplateReplaceDialogProps {
  template: WorkflowTemplate | null;
  loading?: boolean;
  onClose: () => void;
  onConfirm: (template: WorkflowTemplate) => void;
}

export function TemplateReplaceDialog({
  template,
  loading = false,
  onClose,
  onConfirm,
}: TemplateReplaceDialogProps) {
  return (
    <Dialog
      open={Boolean(template)}
      onOpenChange={(open) => {
        if (!open && !loading) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Replace Current Draft?</DialogTitle>
          <DialogDescription>
            Applying the “{template?.title}” template will overwrite your existing canvas nodes and
            connections. Any unsaved changes will be lost.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={loading}
            onClick={() => {
              if (template) onConfirm(template);
            }}
          >
            {loading && <Loader2 className="mr-1.5 size-4 animate-spin" aria-hidden="true" />}
            {loading ? 'Replacing…' : 'Replace Draft'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
