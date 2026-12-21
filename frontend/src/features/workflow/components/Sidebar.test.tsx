/* eslint-disable @typescript-eslint/no-explicit-any */
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Sidebar } from './Sidebar';
import { useDesignerStore } from '../store/designer.store';

// Mock useConnectors hook
vi.mock('../hooks/useCredentials', () => ({
  useConnectors: vi.fn(),
  useConnector: vi.fn(),
}));

import { useConnectors } from '../hooks/useCredentials';

describe('Sidebar', () => {
  afterEach(cleanup);
  it('finds visible nodes by their displayed category (AC-107)', () => {
    vi.mocked(useConnectors).mockReturnValue({ data: [] } as ReturnType<typeof useConnectors>);
    useDesignerStore.setState({
      nodeTypes: [{
        id: 'filter',
        key: 'logic.filter',
        displayName: 'Filter',
        category: 'LOGIC',
        description: 'Filter items',
        icon: 'filter',
        color: '#8B5CF6',
        configSchema: { type: 'object', properties: {} },
        connectorId: null,
      }],
    });
    render(<Sidebar />);

    fireEvent.change(screen.getByRole('textbox', { name: 'Tìm bước' }), {
      target: { value: 'Điều kiện' },
    });

    expect(screen.getByText('Bộ lọc')).toBeTruthy();
  });

  it('renders disabled badge when node belongs to a connector with allowNewCredentials = false', () => {
    // Mock store with two nodes: one Google Sheets (connectorId = 'google-id') and one Filter (no connector)
    useDesignerStore.setState({
      nodeTypes: [
        {
          id: 'node-1',
          key: 'integration.google_sheet.readRows',
          displayName: 'Read Google Sheet Rows',
          icon: 'sheet',
          color: '#34A853',
          category: 'INTEGRATION',
          description: 'Read rows from sheet',
          configSchema: {
            type: 'object',
            properties: {
              credential_id: { type: 'string', 'x-connectorKey': 'google' },
            },
          },
          inputSchema: null,
          outputSchema: null,
          connectorId: 'google-id',
          isActive: true,
        },
        {
          id: 'node-2',
          key: 'logic.filter',
          displayName: 'Filter',
          icon: 'filter',
          color: '#8B5CF6',
          category: 'LOGIC',
          description: 'Filter items',
          configSchema: { type: 'object', properties: {} },
          inputSchema: null,
          outputSchema: null,
          connectorId: null,
          isActive: true,
        },
      ],
    });

    // Mock connectors: Google is disabled
    vi.mocked(useConnectors).mockReturnValue({
      data: [
        {
          id: 'google-id',
          key: 'google',
          name: 'Google',
          authType: 'OAUTH2',
          allowNewCredentials: false,
        },
      ],
    } as any);

    render(<Sidebar />);

    expect(screen.getByText('Đọc dữ liệu từ Google Sheets')).toBeTruthy();
    expect(screen.getByText('Bộ lọc')).toBeTruthy();

    // The Google node should show the disabled badge / info
    const disabledBadge = screen.getByText('Đã tắt');
    expect(disabledBadge).toBeTruthy();
    expect(disabledBadge.closest('[title]')?.getAttribute('title')).toContain(
      'Quản trị viên đã tắt quyền thêm thông tin xác thực',
    );
  });

  it('does not render disabled badge when allowNewCredentials is true', () => {
    useDesignerStore.setState({
      nodeTypes: [
        {
          id: 'node-1',
          key: 'integration.google_sheet.readRows',
          displayName: 'Read Google Sheet Rows',
          icon: 'sheet',
          color: '#34A853',
          category: 'INTEGRATION',
          description: 'Read rows from sheet',
          configSchema: {
            type: 'object',
            properties: {
              credential_id: { type: 'string', 'x-connectorKey': 'google' },
            },
          },
          inputSchema: null,
          outputSchema: null,
          connectorId: 'google-id',
          isActive: true,
        },
      ],
    });

    vi.mocked(useConnectors).mockReturnValue({
      data: [
        {
          id: 'google-id',
          key: 'google',
          name: 'Google',
          authType: 'OAUTH2',
          allowNewCredentials: true,
        },
      ],
    } as any);

    render(<Sidebar />);

    expect(screen.queryByText('Đã tắt')).toBeNull();
  });
});
