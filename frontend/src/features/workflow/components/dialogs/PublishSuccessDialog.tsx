import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

export interface PublishSuccessInfo {
  versionNumber: number;
  isActive: boolean;
}

interface PublishSuccessDialogProps {
  info: PublishSuccessInfo | null;
  onClose: () => void;
  onViewVersions: () => void;
}

export function PublishSuccessDialog({
  info,
  onClose,
  onViewVersions,
}: PublishSuccessDialogProps) {
  return (
    <Dialog
      open={Boolean(info)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Workflow Published</DialogTitle>
          <DialogDescription>
            {info?.isActive
              ? `Version ${info.versionNumber} is now published and listening for events.`
              : `Version ${info?.versionNumber} has been published successfully.`}{' '}
            Would you like to view the version history and run it?
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Stay in Designer
          </Button>
          <Button onClick={onViewVersions}>View Version History</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
