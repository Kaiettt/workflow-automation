import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, ShieldCheck, Copy, Trash2, Loader2 } from 'lucide-react';
import type { RestoreStrategy } from '../types/version.types';

interface RestoreConflictDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targetVersionNumber: number;
  onConfirm: (strategy: RestoreStrategy) => Promise<void>;
  loading?: boolean;
}

export const RestoreConflictDialog: React.FC<RestoreConflictDialogProps> = ({
  open,
  onOpenChange,
  targetVersionNumber,
  onConfirm,
  loading = false,
}) => {
  const [selectedStrategy, setSelectedStrategy] =
    useState<RestoreStrategy>('PUBLISH_THEN_RESTORE');

  const handleConfirm = async () => {
    await onConfirm(selectedStrategy);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && loading) return;
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-w-lg sm:max-w-xl">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <DialogTitle className="text-lg font-semibold">
              Restore version v{targetVersionNumber}
            </DialogTitle>
            <Badge variant="outline">Warning</Badge>
          </div>
          <DialogDescription>
            Your current draft has unpublished changes.
          </DialogDescription>
        </DialogHeader>

        <Alert className="border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-200">
          <AlertTriangle className="size-4 text-amber-600 dark:text-amber-400" />
          <AlertTitle className="font-medium">Unpublished draft changes</AlertTitle>
          <AlertDescription className="text-xs">
            Restoring version <strong>v{targetVersionNumber}</strong> will overwrite your current draft. Choose how to handle your unpublished changes:
          </AlertDescription>
        </Alert>

        <div className={`flex flex-col gap-3 py-2 ${loading ? 'pointer-events-none opacity-60' : ''}`}>
          {/* Option 1: PUBLISH_THEN_RESTORE */}
          <div
            onClick={() => setSelectedStrategy('PUBLISH_THEN_RESTORE')}
            className={`cursor-pointer rounded-lg border p-3.5 transition-all ${
              selectedStrategy === 'PUBLISH_THEN_RESTORE'
                ? 'border-primary bg-primary/5 ring-2 ring-primary/20'
                : 'border-border hover:bg-muted/50'
            }`}
          >
            <div className="flex items-start gap-3">
              <div className="mt-0.5 rounded-full bg-emerald-500/10 p-1.5 text-emerald-600 dark:text-emerald-400">
                <ShieldCheck className="size-4" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">Publish the draft first</span>
                  <Badge variant="secondary" className="text-[10px]">
                    Recommended
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Save your current draft as a new version, then restore version v{targetVersionNumber} into the draft. You can return to the saved version later.
                </p>
              </div>
            </div>
          </div>

          {/* Option 2: BACKUP_THEN_RESTORE */}
          <div
            onClick={() => setSelectedStrategy('BACKUP_THEN_RESTORE')}
            className={`cursor-pointer rounded-lg border p-3.5 transition-all ${
              selectedStrategy === 'BACKUP_THEN_RESTORE'
                ? 'border-primary bg-primary/5 ring-2 ring-primary/20'
                : 'border-border hover:bg-muted/50'
            }`}
          >
            <div className="flex items-start gap-3">
              <div className="mt-0.5 rounded-full bg-blue-500/10 p-1.5 text-blue-600 dark:text-blue-400">
                <Copy className="size-4" />
              </div>
              <div className="flex-1">
                <span className="text-sm font-medium">Create a backup workflow</span>
                <p className="mt-1 text-xs text-muted-foreground">
                  Create a separate workflow to preserve your current draft, then restore v{targetVersionNumber} into this workflow.
                </p>
              </div>
            </div>
          </div>

          {/* Option 3: OVERWRITE */}
          <div
            onClick={() => setSelectedStrategy('OVERWRITE')}
            className={`cursor-pointer rounded-lg border p-3.5 transition-all ${
              selectedStrategy === 'OVERWRITE'
                ? 'border-destructive bg-destructive/5 ring-2 ring-destructive/20'
                : 'border-border hover:bg-muted/50'
            }`}
          >
            <div className="flex items-start gap-3">
              <div className="mt-0.5 rounded-full bg-destructive/10 p-1.5 text-destructive">
                <Trash2 className="size-4" />
              </div>
              <div className="flex-1">
                <span className="text-sm font-medium text-destructive">Discard changes and restore</span>
                <p className="mt-1 text-xs text-muted-foreground">
                  Discard all unpublished changes and restore v{targetVersionNumber}. <em>This cannot be undone after overwriting.</em>
                </p>
              </div>
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant={selectedStrategy === 'OVERWRITE' ? 'destructive' : 'default'}
            onClick={handleConfirm}
            disabled={loading}
          >
            {loading && <Loader2 className="mr-1.5 size-4 animate-spin" aria-hidden="true" />}
            {loading ? 'Restoring…' : 'Confirm restore'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
