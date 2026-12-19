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
          <DialogTitle>Đã phát hành quy trình</DialogTitle>
          <DialogDescription>
            {info?.isActive
              ? `Phiên bản ${info.versionNumber} đã được phát hành và đang lắng nghe sự kiện.`
              : `Đã phát hành phiên bản ${info?.versionNumber}.`}{' '}
            Bạn có muốn mở lịch sử phiên bản để chạy quy trình không?
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Ở lại trình thiết kế
          </Button>
          <Button onClick={onViewVersions}>Xem lịch sử phiên bản</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
