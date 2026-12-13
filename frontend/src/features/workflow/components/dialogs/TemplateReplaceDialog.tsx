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
  onClose: () => void;
  onConfirm: (template: WorkflowTemplate) => void;
}

export function TemplateReplaceDialog({
  template,
  onClose,
  onConfirm,
}: TemplateReplaceDialogProps) {
  return (
    <Dialog
      open={Boolean(template)}
      onOpenChange={(open) => {
        if (!open) onClose();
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
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={() => {
              if (template) onConfirm(template);
            }}
          >
            Replace Draft
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
