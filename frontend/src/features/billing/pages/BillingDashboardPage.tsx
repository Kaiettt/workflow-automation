import { useState } from 'react';
import { CheckCircle2, Loader2, X } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useBillingActions, useBillingPlans, useBillingSubscription, usePaymentHistory } from '../api/billing.api';
import { ExpiredWarningBanner } from '../components/ExpiredWarningBanner';
import { PaymentHistoryTable } from '../components/PaymentHistoryTable';
import { PricingPlansGrid } from '../components/PricingPlansGrid';
import { QuotaUsageCard } from '../components/QuotaUsageCard';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

interface PaymentSuccessState {
  paymentSuccess: true;
  orderCode?: string;
}

function isPaymentSuccessState(state: unknown): state is PaymentSuccessState {
  return (
    typeof state === 'object' &&
    state !== null &&
    'paymentSuccess' in state &&
    (state as { paymentSuccess?: unknown }).paymentSuccess === true
  );
}

export function BillingDashboardPage() {
  const location = useLocation();
  const subscription = useBillingSubscription();
  const plans = useBillingPlans();
  const history = usePaymentHistory();
  const actions = useBillingActions();
  const [redirectError, setRedirectError] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [pendingPlanId, setPendingPlanId] = useState<string | null>(null);
  const actionError = actions.checkout.error ?? actions.downgrade.error ?? actions.switchToFree.error;
  const busy = actions.checkout.isPending || actions.downgrade.isPending || actions.switchToFree.isPending;
  const paymentSuccessState = isPaymentSuccessState(location.state) ? location.state : null;

  const startCheckout = (planId: string) => {
    setRedirectError(false);
    setPendingPlanId(planId);
    actions.checkout.mutate(planId, {
      onSuccess: ({ paymentUrl }) => {
        try {
          const target = new URL(paymentUrl);
          if (target.protocol !== 'https:') throw new Error('Đường dẫn thanh toán không hợp lệ');
          window.location.assign(target.toString());
        } catch {
          setPendingPlanId(null);
          setRedirectError(true);
        }
      },
      onError: () => setPendingPlanId(null),
    });
  };
  const scheduleDowngrade = (planId: string, code: Parameters<typeof actions.downgrade.mutate>[0]) => {
    setPendingPlanId(planId);
    actions.downgrade.mutate(code, { onSettled: () => setPendingPlanId(null) });
  };
  const switchToFree = () => {
    actions.switchToFree.mutate();
  };

  if (subscription.isPending || plans.isPending || history.isPending) {
    return (
      <main className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
        <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          Đang tải thông tin thanh toán…
        </p>
      </main>
    );
  }
  if (subscription.isError || plans.isError || history.isError) return <main className="container mx-auto max-w-7xl space-y-4 px-4 py-8"><h1 className="text-2xl font-bold">Thanh toán</h1><p role="alert">Không tải được thông tin thanh toán. Hãy kiểm tra kết nối rồi thử lại.</p><Button variant="outline" onClick={() => { void subscription.refetch(); void plans.refetch(); void history.refetch(); }}>Thử lại</Button></main>;

  const current = subscription.data;
  return <main className="container mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs text-muted-foreground">Không gian làm việc</p><h1 className="text-2xl font-bold">Thanh toán</h1></div><Button variant="outline" nativeButton={false} render={<Link to="/workflows" />}>Về danh sách quy trình</Button></header>
    {paymentSuccessState && !bannerDismissed && (
      <Alert className="border-emerald-500/40 bg-emerald-50/70 text-emerald-950">
        <CheckCircle2 className="text-emerald-600" aria-hidden="true" />
        <div className="flex items-start justify-between gap-3">
          <div>
            <AlertTitle>Đã xác nhận thanh toán</AlertTitle>
            <AlertDescription className="text-emerald-900/80">
              {paymentSuccessState.orderCode
                ? `Đơn hàng ${paymentSuccessState.orderCode} đã hoàn tất và gói dịch vụ đã được kích hoạt.`
                : 'Bạn đã thanh toán thành công và gói dịch vụ đã được kích hoạt.'}
            </AlertDescription>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label="Bỏ qua"
            onClick={() => setBannerDismissed(true)}
          >
            <X className="size-4" />
          </Button>
        </div>
      </Alert>
    )}
    {current?.status === 'EXPIRED' && <ExpiredWarningBanner busy={busy} onSwitch={() => void switchToFree()} />}
    {current ? <QuotaUsageCard subscription={current} /> : <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">Tài khoản này chưa có gói đăng ký.</p>}
    {(actionError || redirectError) && <p role="alert" className="text-sm text-destructive">{redirectError ? 'Không mở được trang thanh toán. Vui lòng thử lại.' : 'Không thực hiện được thao tác thanh toán. Vui lòng thử lại.'}</p>}
    {actions.downgrade.isSuccess && <p role="status" className="text-sm text-muted-foreground">Gói thấp hơn sẽ được áp dụng từ kỳ thanh toán tiếp theo.</p>}
    {actions.switchToFree.isSuccess && <p role="status" className="text-sm text-muted-foreground">Đã chuyển sang gói miễn phí.</p>}
    {plans.data && <PricingPlansGrid plans={plans.data} subscription={current} busy={busy} pendingPlanId={pendingPlanId} onCheckout={(plan) => void startCheckout(plan.id)} onDowngrade={(plan) => void scheduleDowngrade(plan.id, plan.code)} />}
    {history.data && <PaymentHistoryTable orders={history.data} />}
  </main>;
}
