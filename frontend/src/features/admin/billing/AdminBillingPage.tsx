import { planNameText, statusText } from '@/shared/ui/status-copy';
import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PageControls } from '../components/PageControls';
import { AdminPageHeader } from '../components/AdminPageHeader';
import { PlanEditDialog } from './PlanEditDialog';
import { useAdminBillingPayments, useAdminBillingPlans, useAdminBillingRevenue, useAdminBillingSubscriptions } from './useAdminBilling';
import type { BillingPlanAdmin, BillingPaymentAdmin, BillingSubscriptionAdmin } from '../types/admin.types';

type Tab = 'plans' | 'subscriptions' | 'payments' | 'revenue';
const money = (amount: number) => `${amount.toLocaleString('vi-VN')} ₫`;
const date = (value: string | null) => value ? new Date(value).toLocaleString('vi-VN') : '—';

function StateMessage({ loading, error, empty }: { loading: boolean; error: boolean; empty: boolean }) {
  if (loading) {
    return (
      <p role="status" className="flex items-center gap-2 p-6 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Đang tải dữ liệu thanh toán…
      </p>
    );
  }
  if (error) return <p role="alert" className="p-6 text-sm text-destructive">Không tải được dữ liệu thanh toán. Hãy thử lại.</p>;
  if (empty) return <p className="p-6 text-sm text-muted-foreground">Không tìm thấy dữ liệu thanh toán.</p>;
  return null;
}

function PlansPanel() {
  const { data, isLoading, isFetching, isError } = useAdminBillingPlans();
  const [editing, setEditing] = useState<BillingPlanAdmin | null>(null);
  return <section aria-label="Gói đăng ký" aria-busy={isFetching} className="overflow-hidden rounded-lg border">
    <StateMessage loading={isLoading} error={isError} empty={!isLoading && !isError && data?.length === 0} />
    {!!data?.length && <div className={`overflow-auto transition-opacity ${isFetching ? 'opacity-60' : ''}`}><table className="w-full text-sm"><thead><tr className="border-b text-left"><th className="p-3">Gói dịch vụ</th><th className="p-3">Giá</th><th className="p-3">Hạn mức hằng tháng</th><th className="p-3">Trạng thái</th><th className="p-3">Lần sửa đổi</th><th className="p-3"><span className="sr-only">Thao tác</span></th></tr></thead><tbody>{data.map((plan) => <tr key={plan.id} className="border-b"><td className="p-3">{planNameText(plan.name)} <span className="text-muted-foreground">({plan.code})</span></td><td className="p-3">{money(plan.priceVnd)}</td><td className="p-3">{plan.monthlyQuota.toLocaleString('vi-VN')}</td><td className="p-3">{plan.isActive ? 'Đang hoạt động' : 'Ngừng hoạt động'}</td><td className="p-3">{plan.revision}</td><td className="p-3 text-right"><Button size="sm" variant="outline" onClick={() => setEditing(plan)}>Chỉnh sửa</Button></td></tr>)}</tbody></table></div>}
    <PlanEditDialog plan={editing} open={editing !== null} onClose={() => setEditing(null)} />
  </section>;
}

function SubscriptionsPanel() {
  const [page, setPage] = useState(1); const [q, setQ] = useState(''); const [status, setStatus] = useState('');
  const [planId, setPlanId] = useState('');
  const plansQuery = useAdminBillingPlans();
  const filter = { page, pageSize: 20, q: q.trim() || undefined, status: isSubscriptionStatus(status) ? status : undefined, planId: planId || undefined };
  const query = useAdminBillingSubscriptions(filter);
  return <section aria-label="Đăng ký dịch vụ" className="space-y-3">
    <div className="flex flex-wrap gap-2"><Input type="search" aria-label="Tìm đăng ký theo email" placeholder="Tìm email người dùng" value={q} onChange={(event) => { setQ(event.target.value); setPage(1); }} /><select aria-label="Lọc theo trạng thái đăng ký" className="rounded-md border bg-background px-3 text-sm" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}><option value="">Tất cả trạng thái</option><option value="ACTIVE">Đang hoạt động</option><option value="EXPIRED">Đã hết hạn</option><option value="CANCELLED">Đã hủy</option></select><select aria-label="Lọc theo gói đăng ký" disabled={plansQuery.isLoading} className="rounded-md border bg-background px-3 text-sm disabled:opacity-60" value={planId} onChange={(event) => { setPlanId(event.target.value); setPage(1); }}><option value="">{plansQuery.isLoading ? 'Đang tải các gói…' : plansQuery.isError ? 'Không tải được các gói' : 'Tất cả gói'}</option>{plansQuery.data?.map((plan) => <option value={plan.id} key={plan.id}>{planNameText(plan.name)}</option>)}</select></div>
    <div aria-busy={query.isFetching} className="overflow-hidden rounded-lg border"><StateMessage loading={query.isLoading} error={query.isError} empty={!query.isLoading && !query.isError && query.data?.items.length === 0} />{!!query.data?.items.length && <div className={`overflow-auto transition-opacity ${query.isFetching ? 'opacity-60' : ''}`}><table className="w-full text-sm"><thead><tr className="border-b text-left">{['Người dùng', 'Gói dịch vụ', 'Trạng thái', 'Hạn mức đã dùng', 'Ngày kết thúc kỳ', 'Tự động gia hạn'].map((label) => <th className="p-3" key={label}>{label}</th>)}</tr></thead><tbody>{query.data.items.map((item) => <tr className="border-b" key={item.id}><td className="p-3">{item.userEmail}</td><td className="p-3">{planNameText(item.planName)} ({item.planCode})</td><td className="p-3">{statusText(item.status)}</td><td className="p-3">{item.usedQuota.toLocaleString('vi-VN')} / {item.monthlyQuota.toLocaleString('vi-VN')}</td><td className="p-3">{date(item.currentPeriodEnd)}</td><td className="p-3">{item.autoRenew ? 'Có' : 'Không'}</td></tr>)}</tbody></table></div>}{query.data && <PageControls page={page} total={query.data.total} pageSize={query.data.pageSize} onChange={setPage} />}</div>
  </section>;
}

function PaymentsPanel() {
  const [page, setPage] = useState(1); const [status, setStatus] = useState('');
  const [from, setFrom] = useState(''); const [to, setTo] = useState('');
  const query = useAdminBillingPayments({ page, pageSize: 20, status: isPaymentStatus(status) ? status : undefined, from: from ? new Date(`${from}T00:00:00.000Z`).toISOString() : undefined, to: to ? nextDateExclusive(to) : undefined });
  return <section aria-label="Đơn thanh toán" className="space-y-3">
    <div className="flex flex-wrap items-end gap-3"><select aria-label="Lọc theo trạng thái thanh toán" className="rounded-md border bg-background px-3 py-2 text-sm" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}><option value="">Tất cả trạng thái thanh toán</option><option value="PENDING">Đang chờ</option><option value="COMPLETED">Đã hoàn tất</option><option value="FAILED">Thất bại</option></select><div><label className="mb-1 block text-sm" htmlFor="payment-from">Tạo từ ngày</label><Input id="payment-from" type="date" value={from} onChange={(event) => { setFrom(event.target.value); setPage(1); }} /></div><div><label className="mb-1 block text-sm" htmlFor="payment-to">Tạo đến ngày</label><Input id="payment-to" type="date" value={to} onChange={(event) => { setTo(event.target.value); setPage(1); }} /></div></div>
    <div aria-busy={query.isFetching} className="overflow-hidden rounded-lg border"><StateMessage loading={query.isLoading} error={query.isError} empty={!query.isLoading && !query.isError && query.data?.items.length === 0} />{!!query.data?.items.length && <div className={`overflow-auto transition-opacity ${query.isFetching ? 'opacity-60' : ''}`}><table className="w-full text-sm"><thead><tr className="border-b text-left">{['Đơn hàng', 'Người dùng', 'Gói dịch vụ', 'Số tiền', 'Trạng thái', 'Giao dịch', 'Ngân hàng', 'Thanh toán lúc', 'Ngày tạo'].map((label) => <th className="p-3" key={label}>{label}</th>)}</tr></thead><tbody>{query.data.items.map((item) => <tr className="border-b" key={item.id}><td className="p-3">{item.orderCode}</td><td className="p-3">{item.userEmail}</td><td className="p-3">{planNameText(item.planName)}</td><td className="p-3">{money(item.amountVnd)}</td><td className="p-3">{statusText(item.status)}</td><td className="p-3">{item.transactionNo ?? '—'}</td><td className="p-3">{item.bankCode ?? '—'}</td><td className="p-3">{date(item.payDate)}</td><td className="p-3">{date(item.createdAt)}</td></tr>)}</tbody></table></div>}{query.data && <PageControls page={page} total={query.data.total} pageSize={query.data.pageSize} onChange={setPage} />}</div>
  </section>;
}

function RevenuePanel() {
  const [from, setFrom] = useState(''); const [to, setTo] = useState('');
  const queryFrom = from ? new Date(`${from}T00:00:00.000Z`).toISOString() : '';
  const queryTo = to ? nextDateExclusive(to) : '';
  const query = useAdminBillingRevenue(queryFrom, queryTo);
  const dateRangeValid = Boolean(from && to && from <= to);
  return <section aria-label="Doanh thu theo gói" className="space-y-3">
    <div className="flex flex-wrap items-end gap-3"><div><label className="mb-1 block text-sm" htmlFor="revenue-from">Từ</label><Input id="revenue-from" type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></div><div><label className="mb-1 block text-sm" htmlFor="revenue-to">Đến</label><Input id="revenue-to" type="date" value={to} onChange={(event) => setTo(event.target.value)} /></div></div>
    <div aria-busy={query.isFetching} className="overflow-hidden rounded-lg border">{!from || !to ? <p className="p-6 text-sm text-muted-foreground">Chọn khoảng thời gian để xem doanh thu.</p> : !dateRangeValid ? <p role="alert" className="p-6 text-sm text-destructive">Ngày kết thúc phải từ ngày bắt đầu trở đi.</p> : <><StateMessage loading={query.isLoading} error={query.isError} empty={!query.isLoading && !query.isError && query.data?.length === 0} />{!!query.data?.length && <table className={`w-full text-sm transition-opacity ${query.isFetching ? 'opacity-60' : ''}`}><thead><tr className="border-b text-left"><th className="p-3">Gói dịch vụ</th><th className="p-3">Đơn đã hoàn tất</th><th className="p-3">Doanh thu</th></tr></thead><tbody>{query.data.map((item) => <tr className="border-b" key={item.planId}><td className="p-3">{planNameText(item.planName)} ({item.planCode})</td><td className="p-3">{item.orderCount.toLocaleString('vi-VN')}</td><td className="p-3">{money(item.revenueVnd)}</td></tr>)}</tbody></table>}</>}</div>
  </section>;
}

function isSubscriptionStatus(value: string): value is BillingSubscriptionAdmin['status'] {
  return value === 'ACTIVE' || value === 'EXPIRED' || value === 'CANCELLED';
}
function isPaymentStatus(value: string): value is BillingPaymentAdmin['status'] {
  return value === 'PENDING' || value === 'COMPLETED' || value === 'FAILED';
}
function nextDateExclusive(value: string): string {
  return new Date(Date.parse(`${value}T00:00:00.000Z`) + 86_400_000).toISOString();
}

export function AdminBillingPage() {
  const [tab, setTab] = useState<Tab>('plans');
  const tabs: readonly Tab[] = ['plans', 'subscriptions', 'payments', 'revenue'];
  const content = { plans: <PlansPanel />, subscriptions: <SubscriptionsPanel />, payments: <PaymentsPanel />, revenue: <RevenuePanel /> }[tab];
  const selectAdjacentTab = (current: Tab, direction: -1 | 1) => {
    const currentIndex = tabs.indexOf(current);
    const nextIndex = (currentIndex + direction + tabs.length) % tabs.length;
    const nextTab = tabs[nextIndex] ?? 'plans';
    setTab(nextTab);
    window.requestAnimationFrame(() => document.getElementById(`billing-tab-${nextTab}`)?.focus());
  };
  const labels: Record<Tab, string> = { plans: 'Gói dịch vụ', subscriptions: 'Đăng ký dịch vụ', payments: 'Thanh toán', revenue: 'Doanh thu' };
  return <div className="space-y-6"><AdminPageHeader title="Quản lý thanh toán" description="Quản lý gói dịch vụ và xem đăng ký của khách hàng, đơn thanh toán và doanh thu." eyebrow="Đăng ký và thanh toán" />
    <div role="tablist" aria-label="Các mục thanh toán" className="flex flex-wrap gap-2">{tabs.map((item) => <Button key={item} id={`billing-tab-${item}`} role="tab" tabIndex={tab === item ? 0 : -1} aria-controls="billing-tab-panel" aria-selected={tab === item} variant={tab === item ? 'default' : 'outline'} onKeyDown={(event) => { if (event.key === 'ArrowRight') { event.preventDefault(); selectAdjacentTab(item, 1); } if (event.key === 'ArrowLeft') { event.preventDefault(); selectAdjacentTab(item, -1); } }} onClick={() => setTab(item)}>{labels[item]}</Button>)}</div>
    <div id="billing-tab-panel" role="tabpanel" tabIndex={0} aria-labelledby={`billing-tab-${tab}`}>{content}</div>
  </div>;
}
