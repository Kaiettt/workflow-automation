import { statusText } from '@/shared/ui/status-copy';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { PaymentOrder } from '../types/billing.types';

export function PaymentHistoryTable({ orders }: { orders: PaymentOrder[] }) {
  return <Card>
    <CardHeader><CardTitle>Lịch sử thanh toán</CardTitle></CardHeader>
    <CardContent className="overflow-x-auto">
      {orders.length === 0 ? <p className="text-sm text-muted-foreground">Chưa có giao dịch.</p> : <table className="w-full text-left text-sm">
        <thead><tr className="border-b text-muted-foreground"><th className="p-2">Đơn hàng</th><th className="p-2">Ngày</th><th className="p-2">Số tiền</th><th className="p-2">Trạng thái</th></tr></thead>
        <tbody>{orders.map((order) => <tr key={order.id} className="border-b last:border-0"><td className="p-2 font-mono">{order.orderCode}</td><td className="p-2">{new Intl.DateTimeFormat('vi-VN').format(new Date(order.createdAt))}</td><td className="p-2">{order.amountVnd.toLocaleString('vi-VN')} ₫</td><td className="p-2">{statusText(order.status)}</td></tr>)}</tbody>
      </table>}
    </CardContent>
  </Card>;
}
