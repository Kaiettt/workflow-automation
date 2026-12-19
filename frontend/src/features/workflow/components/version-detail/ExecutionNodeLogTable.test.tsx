import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ExecutionNodeLogTable } from './ExecutionNodeLogTable';
import type { NodeLogRecord } from '../../types/execution.types';

describe('ExecutionNodeLogTable', () => {
  afterEach(cleanup);

  const mockLogs: NodeLogRecord[] = [
    {
      id: 'log-1',
      nodeId: 'webhook-node',
      nodeKey: 'trigger.webhook',
      status: 'SUCCESS',
      startedAt: '2026-11-10T08:00:00.000Z',
      durationMs: 42,
      input: { body: { amount: 100 } },
      output: { ok: true },
      errorMessage: null,
    },
    {
      id: 'log-2',
      nodeId: 'filter-node',
      nodeKey: 'logic.filter',
      status: 'FAILED',
      startedAt: '2026-11-10T08:00:01.000Z',
      durationMs: 15,
      input: { amount: 100 },
      output: null,
      errorMessage: 'Field "amount" evaluation failed',
    },
  ];

  it('renders table headers and node logs', () => {
    render(<ExecutionNodeLogTable nodeLogs={mockLogs} />);

    expect(screen.getByText('Nhật ký chạy từng bước')).toBeTruthy();
    expect(screen.getByText('webhook-node')).toBeTruthy();
    expect(screen.getByText('filter-node')).toBeTruthy();
    expect(screen.getByText('trigger.webhook')).toBeTruthy();
    expect(screen.getByText('Thành công')).toBeTruthy();
    expect(screen.getByText('Thất bại')).toBeTruthy();
  });

  it('toggles expansion to show input, output, and error message', () => {
    render(<ExecutionNodeLogTable nodeLogs={mockLogs} />);

    // Initially accordion details are not expanded
    expect(screen.queryByText('Field "amount" evaluation failed')).toBeNull();

    // Click to expand filter-node
    fireEvent.click(screen.getByTestId('node-log-row-filter-node'));

    // Now error and payload view should be visible
    expect(screen.getByText('Field "amount" evaluation failed')).toBeTruthy();
    expect(screen.getByText('Dữ liệu đầu vào')).toBeTruthy();
    expect(screen.getByText('Dữ liệu đầu ra')).toBeTruthy();
  });

  it('displays empty state message when no node logs exist', () => {
    render(<ExecutionNodeLogTable nodeLogs={[]} />);
    expect(screen.getByText('Chưa ghi nhận nhật ký bước nào.')).toBeTruthy();
  });

  it.each([
    ['RUNNING', 'Đang chạy'],
    ['SKIPPED', 'Đã bỏ qua'],
    ['TIMEOUT', 'Hết thời gian chờ'],
    ['FUTURE_STATUS', 'Không rõ'],
  ])('renders status %s as %s', (status, label) => {
    const log = { ...mockLogs[0], status };
    render(<ExecutionNodeLogTable nodeLogs={[log]} />);

    const row = within(screen.getByTestId(`node-log-row-${log.nodeId}`));
    expect(row.getByText(label)).toBeTruthy();
    expect(row.queryByText('Thất bại')).toBeNull();
  });

  it.each([[42, '42 ms'], [0, '0 ms'], [null, '—'], [undefined, '—']])(
    'renders Duration from durationMs=%s',
    (durationMs, text) => {
      const log = { ...mockLogs[0], durationMs };
      render(<ExecutionNodeLogTable nodeLogs={[log]} />);

      const cells = within(screen.getByTestId(`node-log-row-${log.nodeId}`)).getAllByRole('cell');
      expect(cells[4].textContent).toBe(text);
    },
  );
});

