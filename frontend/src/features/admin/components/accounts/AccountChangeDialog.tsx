import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { Account, AccountChangeAction } from '@/features/admin/types/admin.types';

interface AccountChangeDialogProps {
  account: Account;
  action: AccountChangeAction | null;
  reason: string;
  pending: boolean;
  onReasonChange: (reason: string) => void;
  onClose: () => void;
  onConfirm: () => void;
}

export function AccountChangeDialog({ account, action, reason, pending, onReasonChange, onClose, onConfirm }: AccountChangeDialogProps) {
  const title = action === 'role' ? 'Đổi vai trò tài khoản' : account.isActive ? 'Khóa tài khoản' : 'Mở khóa tài khoản';
  const description = action === 'role'
    ? `Tài khoản sẽ đổi từ vai trò ${account.role === 'ADMIN' ? 'quản trị viên' : 'người dùng'} sang ${account.role === 'ADMIN' ? 'người dùng' : 'quản trị viên'}.`
    : account.isActive
      ? 'Hệ thống sẽ chặn đăng nhập và các lượt chạy mới. Lượt chạy đang chờ sẽ bị hủy, lượt chạy đang thực thi vẫn tiếp tục đến khi hoàn tất. Dữ liệu tài khoản sẽ được lưu giữ.'
      : 'Tài khoản có thể đăng nhập và nhận sự kiện mới. Các lượt chạy đã hủy cần được chạy lại thủ công.';

  return (
    <Dialog open={action !== null} onOpenChange={(open) => { if (!open && !pending) onClose(); }}>
      <DialogContent className="sm:max-w-md" showCloseButton={!pending}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="leading-relaxed">
            <span className="mb-2 block break-all font-medium text-foreground">{account.email}</span>
            {description} Các phiên đăng nhập hiện tại sẽ kết thúc.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="change-reason">Lý do (5–500 ký tự)</Label>
          <Textarea id="change-reason" value={reason} maxLength={500} rows={4} onChange={(event) => onReasonChange(event.target.value)} placeholder="Nhập lý do thay đổi." disabled={pending} className="resize-none" />
          <div className="flex justify-between gap-3 text-[11px] text-muted-foreground"><span>Tránh đưa thông tin bí mật hoặc dữ liệu người dùng vào lý do.</span><span className="shrink-0 tabular-nums">{reason.trim().length}/500</span></div>
        </div>
        <DialogFooter>
          <Button variant="outline" disabled={pending} onClick={onClose}>Hủy</Button>
          <Button variant={action === 'active' && account.isActive ? 'destructive' : 'default'} disabled={pending || reason.trim().length < 5} onClick={onConfirm}>{pending ? 'Đang cập nhật…' : 'Xác nhận thay đổi'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
