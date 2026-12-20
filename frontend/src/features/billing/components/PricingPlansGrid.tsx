import { planNameText } from '@/shared/ui/status-copy';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { BillingPlan, CurrentSubscription } from '../types/billing.types';

interface Props {
  plans: BillingPlan[];
  subscription: CurrentSubscription | null;
  busy: boolean;
  pendingPlanId?: string | null;
  onCheckout: (plan: BillingPlan) => void;
  onDowngrade: (plan: BillingPlan) => void;
}

export function PricingPlansGrid({ plans, subscription, busy, pendingPlanId = null, onCheckout, onDowngrade }: Props) {
  const currentPrice = subscription?.plan.priceVnd ?? 0;
  const canDowngrade = subscription?.status === 'ACTIVE';
  return <section aria-labelledby="pricing-heading" className="space-y-4">
    <h2 id="pricing-heading" className="text-xl font-semibold">Các gói dịch vụ</h2>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {plans.map((plan) => {
        const current = plan.id === subscription?.plan.id;
        const upgrade = plan.priceVnd > currentPrice;
        const isPendingPlan = busy && pendingPlanId === plan.id;
        return <Card key={plan.id}>
          <CardHeader><CardTitle>{planNameText(plan.name)}</CardTitle><p className="text-sm text-muted-foreground">{plan.monthlyQuota.toLocaleString('vi-VN')} lượt chạy/tháng</p></CardHeader>
          <CardContent className="space-y-4">
            <p className="text-2xl font-bold">{plan.priceVnd === 0 ? 'Miễn phí' : `${plan.priceVnd.toLocaleString('vi-VN')} ₫`}<span className="text-xs font-normal text-muted-foreground"> /tháng</span></p>
            <Button className="w-full" variant={current ? 'outline' : 'default'} disabled={busy || current || (!upgrade && !canDowngrade)} onClick={() => upgrade ? onCheckout(plan) : onDowngrade(plan)}>
              {isPendingPlan && <Loader2 className="mr-1.5 size-4 animate-spin" aria-hidden="true" />}
              {isPendingPlan
                ? (upgrade ? 'Đang chuyển hướng…' : 'Đang lên lịch…')
                : current
                  ? 'Gói hiện tại'
                  : upgrade
                    ? 'Nâng cấp'
                    : 'Lên lịch hạ gói'}
            </Button>
          </CardContent>
        </Card>;
      })}
    </div>
  </section>;
}
