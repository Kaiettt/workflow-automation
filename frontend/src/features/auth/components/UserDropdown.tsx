import { ChevronDown, CircleUserRound, LogOut, Shield } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useAuthStore } from '../store/auth.store';
import { authApi } from '../api/auth.api';

export function UserDropdown() {
  const { user, logout } = useAuthStore();
  const [loggingOut, setLoggingOut] = useState(false);
  if (!user) return null;

  const handleLogout = async () => {
    const sessionGeneration = useAuthStore.getState().sessionGeneration;
    setLoggingOut(true);
    let revocationFailed = false;
    try {
      await authApi.logout();
    } catch {
      revocationFailed = true;
    } finally {
      if (useAuthStore.getState().sessionGeneration === sessionGeneration) {
        logout();
        if (revocationFailed) {
          window.alert('Đã đăng xuất khỏi trình duyệt. Chưa xác nhận được việc thu hồi phiên trên máy chủ.');
        }
      }
      setLoggingOut(false);
    }
  };
  return <DropdownMenu><DropdownMenuTrigger render={<Button variant="outline" className="h-8 text-xs" aria-label={`Menu tài khoản của ${user.name}`} />}>
    <CircleUserRound className="size-4 sm:hidden" /><span className="hidden max-w-28 truncate sm:inline">{user.name}</span><Badge variant="secondary" className="hidden sm:inline-flex">{user.role === 'ADMIN' ? 'Quản trị' : 'Người dùng'}</Badge><ChevronDown className="size-3" />
  </DropdownMenuTrigger><DropdownMenuContent align="end" className="w-64"><DropdownMenuGroup><DropdownMenuLabel>{user.name}</DropdownMenuLabel><DropdownMenuItem disabled>{user.email}</DropdownMenuItem><DropdownMenuItem disabled><Shield />Vai trò: {user.role === 'ADMIN' ? 'Quản trị' : 'Người dùng'}</DropdownMenuItem></DropdownMenuGroup><DropdownMenuSeparator />
    {user.role === 'ADMIN' && <DropdownMenuItem render={<a href="/admin" />}>Quản trị nền tảng</DropdownMenuItem>}
    {user.role === 'CLIENT' && <DropdownMenuItem render={<Link to="/billing" />}>Thanh toán và gói dịch vụ</DropdownMenuItem>}
    <DropdownMenuItem disabled={loggingOut} onClick={() => void handleLogout()}><LogOut />{loggingOut ? 'Đang đăng xuất…' : 'Đăng xuất'}</DropdownMenuItem>
  </DropdownMenuContent></DropdownMenu>;
}
