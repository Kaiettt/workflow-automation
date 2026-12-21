import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { NodeOutputInspector } from './NodeOutputInspector';

it('U01 previews the selected Sheets operation without a live request', () => {
  const props = { nodeName: 'Khách', nodeKey: 'integration.google_sheet.readRows' };
  const view = render(<NodeOutputInspector {...props} config={{ operation: 'find' }} />);
  expect(screen.getByText('Kết quả khi tìm được khách hàng.')).toBeTruthy();
  view.rerender(<NodeOutputInspector {...props} config={{ operation: 'append' }} />);
  expect(screen.getByText('Hàng đã ghi thành công.')).toBeTruthy();
});
