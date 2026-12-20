import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import type { WorkflowSummary } from '../../types/workflow.types';

interface DeleteWorkflowDialogProps {
  workflow: WorkflowSummary | null;
  open: boolean;
  isDeleting: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export const DeleteWorkflowDialog: React.FC<DeleteWorkflowDialogProps> = ({
  workflow,
  open,
  isDeleting,
  onConfirm,
  onClose,
}) => {
  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen && !isDeleting) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Xóa quy trình?</DialogTitle>
          <DialogDescription>
            Thao tác này sẽ xóa vĩnh viễn “{workflow?.name}”, bao gồm các phiên bản đã phát hành và lịch sử chạy. Bạn không thể hoàn tác thao tác này.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" disabled={isDeleting} onClick={onClose}>
            Hủy
          </Button>
          <Button
            variant="destructive"
            disabled={isDeleting}
            onClick={onConfirm}
          >
            {isDeleting ? 'Đang xóa…' : 'Xóa quy trình'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

