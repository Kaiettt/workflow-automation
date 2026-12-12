import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { NodeGuideDialog } from './NodeGuideDialog';

afterEach(cleanup);

describe('NodeGuideDialog', () => {
  it('renders practical examples for a known node type', () => {
    render(
      <NodeGuideDialog
        open={true}
        onOpenChange={vi.fn()}
        nodeKey="http.request"
        displayName="HTTP Request"
      />,
    );

    expect(screen.getByText('Hướng dẫn: HTTP Request')).toBeTruthy();
    expect(screen.getByText('Ví dụ thực tế')).toBeTruthy();
    expect(screen.getByText('Gọi GET API lấy thông tin đơn hàng')).toBeTruthy();
  });

  it('renders a fallback message for an unknown node type', () => {
    render(
      <NodeGuideDialog
        open={true}
        onOpenChange={vi.fn()}
        nodeKey="action.custom_unknown"
        displayName="Custom Node"
        description="Node tùy chỉnh"
      />,
    );

    expect(screen.getByText('Hướng dẫn: Custom Node')).toBeTruthy();
    expect(screen.getByText('Node tùy chỉnh')).toBeTruthy();
    expect(screen.getByText('Chưa có ví dụ riêng cho Custom Node')).toBeTruthy();
  });
});
