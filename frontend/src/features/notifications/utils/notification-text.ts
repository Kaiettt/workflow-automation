import type { NotificationItem } from '../types/notification.types';
import { planNameText } from '@/shared/ui/status-copy';

const titles: Record<NotificationItem['type'], string> = {
  WORKFLOW_SUCCEEDED: 'Chạy quy trình thành công',
  WORKFLOW_FAILED: 'Chạy quy trình thất bại',
  PAYMENT_SUCCEEDED: 'Thanh toán thành công',
  PLAN_CHANGED: 'Gói đăng ký đã thay đổi',
};

const bodies = new Map([
  ['Your workflow run completed successfully.', 'Lượt chạy quy trình đã hoàn tất thành công.'],
  ['A workflow run failed. Open the workflow to review its execution.', 'Một lượt chạy thất bại. Mở quy trình để xem chi tiết lượt chạy.'],
  ['Open the workflow to review its execution.', 'Mở quy trình để xem chi tiết lượt chạy.'],
  ['Your payment was successful and your subscription is active.', 'Thanh toán thành công và gói đăng ký đã được kích hoạt.'],
]);

export function notificationText(item: NotificationItem) {
  const planChange = item.type === 'PLAN_CHANGED'
    ? /^Your plan changed from (.+?) to (.+)\.$/.exec(item.body)
    : null;

  return {
    title: titles[item.type] ?? item.title,
    body: planChange
      ? `Gói của bạn đã chuyển từ ${planChange[1] === 'your previous plan' ? 'gói trước đó' : planNameText(planChange[1])} sang ${planNameText(planChange[2])}.`
      : bodies.get(item.body) ?? item.body,
  };
}
