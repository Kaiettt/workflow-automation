import { Link, NavLink, Outlet } from 'react-router-dom';
import { ArrowLeft, Blocks, Cable, LayoutDashboard, Shield, UsersRound, Activity, History, CreditCard } from 'lucide-react';

import { AppHeader } from '@/components/layout/AppHeader';
import { FlowPilotBrand } from '@/components/layout/FlowPilotBrand';
import { Button } from '@/components/ui/button';
import { UserDropdown } from '@/features/auth';
import { NotificationBell } from '@/features/notifications';
import { cn } from '@/lib/utils';

export function AdminLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <AppHeader>
        <div className="flex items-center gap-4 sm:gap-6">
          <FlowPilotBrand />
          <span className="hidden text-sm text-muted-foreground/40 sm:inline">/</span>
          <span className="hidden items-center gap-1.5 text-xs font-medium text-muted-foreground sm:inline-flex">
            <Shield className="size-3.5" /> Quản trị
          </span>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <Button variant="outline" size="sm" className="h-8 text-xs" aria-label="Về không gian làm việc" nativeButton={false} render={<Link to="/workflows" />}>
            <ArrowLeft className="size-3.5" />
            <span className="hidden sm:inline">Về không gian làm việc</span>
          </Button>
          <NotificationBell />
          <UserDropdown />
        </div>
      </AppHeader>

      <div className="border-b border-border bg-muted/20">
        <nav aria-label="Điều hướng quản trị" className="container mx-auto flex max-w-7xl items-center gap-6 overflow-x-auto px-4 sm:px-6 lg:px-8">
          {[
            { to: '/admin', label: 'Tổng quan', icon: LayoutDashboard, end: true },
            { to: '/admin/users', label: 'Người dùng', icon: UsersRound, end: false },
            { to: '/admin/connectors', label: 'Trình kết nối', icon: Cable, end: false },
            { to: '/admin/node-types', label: 'Loại bước', icon: Blocks, end: false },
            { to: '/admin/executions', label: 'Lượt chạy', icon: Activity, end: false },
            { to: '/admin/audit-events', label: 'Nhật ký quản trị', icon: History, end: false },
            { to: '/admin/billing', label: 'Thanh toán', icon: CreditCard, end: false },
          ].map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => cn('inline-flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 py-3.5 text-xs font-medium transition-colors', isActive ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground')}>
              <item.icon className="size-3.5" /> {item.label}
            </NavLink>
          ))}
        </nav>
      </div>

      <main className="container mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-8 sm:space-y-8 sm:px-6 lg:px-8">
        <Outlet />
      </main>
      <footer className="border-t border-border">
        <div className="container mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-5 text-[11px] text-muted-foreground sm:px-6 lg:px-8">
          <span>FlowPilot <span className="mx-1.5 text-border">/</span> Quản trị nền tảng</span>
          <span>Tự động hóa quy trình trực quan</span>
        </div>
      </footer>
    </div>
  );
}
