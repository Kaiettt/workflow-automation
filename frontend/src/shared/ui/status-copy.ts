const statusLabels = new Map<string, string>([
  ['ACTIVE', 'Đang hoạt động'],
  ['INACTIVE', 'Ngừng hoạt động'],
  ['CANCELLED', 'Đã hủy'],
  ['COMPLETED', 'Đã hoàn tất'],
  ['EXPIRED', 'Đã hết hạn'],
  ['FAILED', 'Thất bại'],
  ['PENDING', 'Đang chờ'],
  ['WAITING', 'Đang chờ'],
  ['QUEUED', 'Đang xếp hàng'],
  ['RUNNING', 'Đang chạy'],
  ['SKIPPED', 'Đã bỏ qua'],
  ['SUCCESS', 'Thành công'],
  ['TIMEOUT', 'Hết thời gian chờ'],
  ['DRAFT', 'Bản nháp'],
  ['PUBLISHED', 'Đã phát hành'],
  ['ARCHIVED', 'Đã lưu trữ'],
]);

export function statusText(status: string): string {
  return statusLabels.get(status) ?? 'Không rõ';
}

const defaultPlanNames = new Map<string, string>([
  ['Free', 'Miễn phí'],
  ['FREE', 'Miễn phí'],
  ['Starter', 'Khởi đầu'],
  ['STARTER', 'Khởi đầu'],
  ['Pro', 'Chuyên nghiệp'],
  ['PRO', 'Chuyên nghiệp'],
  ['Business', 'Doanh nghiệp'],
  ['BUSINESS', 'Doanh nghiệp'],
]);

export function planNameText(name: string): string {
  return defaultPlanNames.get(name) ?? name;
}
