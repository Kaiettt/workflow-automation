import type { AriaLabelConfig } from '@xyflow/react';

const directions: Record<string, string> = {
  up: 'lên',
  down: 'xuống',
  left: 'sang trái',
  right: 'sang phải',
};

export const flowAccessibility: AriaLabelConfig = {
  'node.a11yDescription.default': 'Nhấn Enter hoặc phím cách để chọn bước. Dùng phím mũi tên để di chuyển, Delete để xóa hoặc Escape để bỏ chọn.',
  'node.a11yDescription.keyboardDisabled': 'Nhấn Enter hoặc phím cách để chọn bước. Nhấn Escape để bỏ chọn.',
  'node.a11yDescription.ariaLiveMessage': ({ direction, x, y }) =>
    `Đã di chuyển bước ${directions[direction] ?? ''} đến vị trí ${x}, ${y}.`,
  'edge.a11yDescription.default': 'Nhấn Enter hoặc phím cách để chọn kết nối. Nhấn Delete để xóa hoặc Escape để bỏ chọn.',
  'controls.ariaLabel': 'Điều khiển sơ đồ',
  'controls.zoomIn.ariaLabel': 'Phóng to',
  'controls.zoomOut.ariaLabel': 'Thu nhỏ',
  'controls.fitView.ariaLabel': 'Xem vừa khung',
  'controls.interactive.ariaLabel': 'Bật hoặc tắt tương tác',
  'minimap.ariaLabel': 'Sơ đồ thu nhỏ',
  'handle.ariaLabel': 'Cổng kết nối',
};
