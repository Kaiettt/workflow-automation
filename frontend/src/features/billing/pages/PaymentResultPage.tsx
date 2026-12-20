import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Ban, CheckCircle2, Clock, Loader2, XCircle } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { billingKeys, usePaymentOrder } from '../api/billing.api';
import type { PaymentOrder } from '../types/billing.types';

const REDIRECT_DELAY_SECONDS = 3;

interface ResultPresentation {
  title: string;
  description: string;
  badgeLabel?: string;
  badgeVariant?: 'default' | 'secondary' | 'destructive' | 'outline';
  badgeClassName?: string;
  icon: typeof CheckCircle2;
  iconClassName: string;
}

function getResultPresentation(
  txnRef: string,
  isPending: boolean,
  isError: boolean,
  order: PaymentOrder | undefined,
): ResultPresentation {
  if (!txnRef) {
    return {
      title: 'Không xác minh được thanh toán',
      description: 'Kết quả trả về từ trang thanh toán thiếu mã đơn hàng.',
      icon: AlertTriangle,
      iconClassName: 'text-amber-600',
    };
  }
  if (isPending) {
    return {
      title: 'Đang kiểm tra thanh toán…',
      description: 'Hệ thống đang xác nhận trạng thái đơn hàng với dịch vụ thanh toán.',
      icon: Loader2,
      iconClassName: 'animate-spin text-primary',
    };
  }
  if (isError || !order) {
    return {
      title: 'Không xác minh được thanh toán',
      description: 'Quay lại trang thanh toán để kiểm tra lịch sử giao dịch.',
      icon: AlertTriangle,
      iconClassName: 'text-destructive',
    };
  }
  switch (order.status) {
    case 'COMPLETED':
      return {
        title: 'Thanh toán thành công',
        description: 'Giao dịch đã được xác nhận và gói dịch vụ đã được kích hoạt.',
        badgeLabel: 'Đã hoàn tất',
        badgeVariant: 'outline',
        badgeClassName: 'border-emerald-500/40 bg-emerald-50 text-emerald-700',
        icon: CheckCircle2,
        iconClassName: 'text-emerald-600',
      };
    case 'FAILED':
      return {
        title: 'Thanh toán thất bại',
        description:
          'Giao dịch thất bại và bạn chưa bị tính phí. Hãy kiểm tra thông tin thanh toán rồi thử lại.',
        badgeLabel: 'Thất bại',
        badgeVariant: 'destructive',
        icon: XCircle,
        iconClassName: 'text-destructive',
      };
    case 'CANCELLED':
      return {
        title: 'Đã hủy thanh toán',
        description: 'Bạn chưa bị tính phí vì giao dịch đã bị hủy trước khi hoàn tất.',
        badgeLabel: 'Đã hủy',
        badgeVariant: 'secondary',
        icon: Ban,
        iconClassName: 'text-amber-600',
      };
    case 'PENDING':
      return {
        title: 'Đang chờ xác nhận thanh toán',
        description:
          'Đơn vị thanh toán đang xác nhận giao dịch. Bạn có thể kiểm tra lại sau hoặc quay lại trang thanh toán.',
        badgeLabel: 'Đang chờ',
        badgeVariant: 'outline',
        badgeClassName: 'border-amber-500/40 bg-amber-50 text-amber-700',
        icon: Clock,
        iconClassName: 'text-amber-600',
      };
  }
}

export function PaymentResultPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const txnRef = params.get('txnRef')?.trim() ?? '';
  const order = usePaymentOrder(txnRef);

  const isCompleted = order.data?.status === 'COMPLETED';
  const completedOrderCode = isCompleted ? order.data?.orderCode : undefined;
  const [secondsLeft, setSecondsLeft] = useState(REDIRECT_DELAY_SECONDS);

  useEffect(() => {
    if (!isCompleted || !completedOrderCode) return;

    void queryClient.invalidateQueries({ queryKey: billingKeys.subscription });
    void queryClient.invalidateQueries({ queryKey: billingKeys.history });

    let remaining = REDIRECT_DELAY_SECONDS;
    const timer = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        window.clearInterval(timer);
        void navigate('/billing', {
          replace: true,
          state: { paymentSuccess: true, orderCode: completedOrderCode },
        });
        return;
      }
      setSecondsLeft(remaining);
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isCompleted, completedOrderCode, navigate, queryClient]);

  const presentation = getResultPresentation(txnRef, order.isPending, order.isError, order.data);
  const StatusIcon = presentation.icon;
  const canRetryCheck = Boolean(txnRef) && (order.isError || order.data?.status === 'PENDING');
  const isFailureOrCancel = order.data?.status === 'FAILED' || order.data?.status === 'CANCELLED';

  return (
    <main className="container mx-auto flex min-h-[70vh] max-w-2xl items-center px-4 py-12">
      <Card className="w-full">
        <CardHeader className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <StatusIcon className={`size-7 shrink-0 ${presentation.iconClassName}`} aria-hidden="true" />
              <CardTitle className="text-xl">{presentation.title}</CardTitle>
            </div>
            {presentation.badgeLabel && (
              <Badge variant={presentation.badgeVariant} className={presentation.badgeClassName}>
                {presentation.badgeLabel}
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">{presentation.description}</p>
        </CardHeader>

        <CardContent className="space-y-5">
          {order.data && (
            <dl className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/30 p-4 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">Mã đơn hàng</dt>
                <dd className="font-mono font-medium">{order.data.orderCode}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Số tiền</dt>
                <dd className="font-medium">{order.data.amountVnd.toLocaleString('vi-VN')} ₫</dd>
              </div>
            </dl>
          )}

          {order.isError && txnRef && (
            <Alert variant="destructive">
              <AlertDescription>
                Không truy xuất được đơn hàng. Trạng thái thanh toán chưa được xác nhận.
              </AlertDescription>
            </Alert>
          )}

          {order.isPending && txnRef && (
            <p role="status" className="text-sm text-muted-foreground">
              Đang xác minh với máy chủ…
            </p>
          )}

          {isCompleted && completedOrderCode && (
            <p role="status" className="text-sm text-muted-foreground">
              Tự động về trang thanh toán sau {secondsLeft} giây…
            </p>
          )}

          <div className="flex flex-wrap gap-3">
            {isCompleted && completedOrderCode ? (
              <Button
                nativeButton={false}
                render={
                  <Link
                    to="/billing"
                    replace
                    state={{ paymentSuccess: true, orderCode: completedOrderCode }}
                  />
                }
              >
                Đến trang thanh toán
              </Button>
            ) : isFailureOrCancel ? (
              <Button nativeButton={false} render={<Link to="/billing" />}>
                Thử lại
              </Button>
            ) : (
              <>
                {canRetryCheck && (
                  <Button
                    disabled={order.isFetching}
                    onClick={() => void order.refetch()}
                  >
                    {order.isFetching && (
                      <Loader2 className="mr-1.5 size-4 animate-spin" aria-hidden="true" />
                    )}
                    {order.isFetching ? 'Đang kiểm tra…' : 'Kiểm tra lại trạng thái'}
                  </Button>
                )}
                <Button
                  variant={canRetryCheck ? 'outline' : 'default'}
                  nativeButton={false}
                  render={<Link to="/billing" />}
                >
                  Về trang thanh toán
                </Button>
              </>
            )}
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
