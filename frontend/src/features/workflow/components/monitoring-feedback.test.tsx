import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { EventTriggerInfo } from './EventTriggerInfo';
import { VersionHistoryDialog } from './VersionHistoryDialog';
import { WebhookUrlField } from './config-fields/WebhookUrlField';
import { ExecutionControlBar } from './version-detail/ExecutionControlBar';
import { ExecutionResultStats } from './version-detail/ExecutionResultStats';
import type { ExecutionResult } from '../types/execution.types';

const mocks = vi.hoisted(() => ({
  versions: vi.fn(), draft: vi.fn(), activation: vi.fn(), webhooks: vi.fn(),
}));

vi.mock('../hooks/useWorkflowVersions', () => ({
  useWorkflowVersions: () => mocks.versions(),
  useDraftStatus: () => mocks.draft(),
  useRestoreVersion: () => ({ isPending: false }),
}));
vi.mock('../hooks/useWorkflowTriggers', () => ({
  useActivation: () => mocks.activation(),
  useNodeWebhooks: () => mocks.webhooks(),
}));

const execution: ExecutionResult = {
  id: 'execution-1', workflowId: 'workflow-1', workflowVersionId: 'version-1',
  startedAt: '2026-12-21T10:00:00Z', status: 'SUCCESS', durationMs: 100,
};

beforeEach(() => {
  mocks.versions.mockReturnValue({ data: [], isLoading: false });
  mocks.draft.mockReturnValue({});
  mocks.activation.mockReturnValue({});
  mocks.webhooks.mockReturnValue({});
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(navigator, 'clipboard');
  vi.restoreAllMocks();
});

function clipboard(writeText: (value: string) => Promise<void>) {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
}

it('reports clipboard rejection without a success checkmark (AC-114)', async () => {
  clipboard(vi.fn().mockRejectedValue(new Error('clipboard denied')));
  render(<ExecutionResultStats executionResult={execution} />);
  const button = screen.getByTitle('Sao chép mã lượt chạy');
  await act(async () => { fireEvent.click(button); });
  expect(button.querySelector('.lucide-check')).toBeNull();
  expect(screen.getByRole('alert').textContent).toContain('Không sao chép được');
});

it('does not carry a copy confirmation to another execution (AC-115)', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  clipboard(writeText);
  const { rerender } = render(<ExecutionResultStats executionResult={execution} />);
  await act(async () => { fireEvent.click(screen.getByTitle('Sao chép mã lượt chạy')); });
  expect(screen.getByTitle('Sao chép mã lượt chạy').querySelector('.lucide-check')).not.toBeNull();
  rerender(<ExecutionResultStats executionResult={{ ...execution, id: 'execution-2' }} />);
  expect(screen.getByTitle('Sao chép mã lượt chạy').querySelector('.lucide-check')).toBeNull();
  expect(writeText.mock.calls).toEqual([['execution-1']]);
});

it('does not show active timing for an execution cancelled before starting (AC-116)', () => {
  render(<ExecutionResultStats executionResult={{ ...execution, status: 'CANCELLED', startedAt: null, durationMs: null }} />);
  expect(screen.getByText('Đã hủy')).toBeTruthy();
  expect(screen.getByText('Chưa bắt đầu')).toBeTruthy();
  expect(screen.getByText('—')).toBeTruthy();
  expect(screen.queryByText('Đang chờ trong hàng đợi')).toBeNull();
});

it('does not report an empty version history on a load failure (AC-117)', () => {
  mocks.versions.mockReturnValue({ isError: true, refetch: vi.fn() });
  render(<VersionHistoryDialog workflowId="workflow-1" open onOpenChange={vi.fn()} onRestoreSuccess={vi.fn()} />);
  expect(screen.getByText('Không tải được lịch sử phiên bản.')).toBeTruthy();
  expect(screen.queryByText('Chưa có phiên bản đã phát hành.')).toBeNull();
});

it('reports webhook lookup failure and can retry it (AC-118)', () => {
  const refetch = vi.fn();
  mocks.webhooks.mockReturnValue({ isError: true, refetch });
  render(<WebhookUrlField workflowId="workflow-1" nodeId="node-1" />);
  expect(screen.getByRole('alert').textContent).toContain('Không tải được URL webhook');
  expect(screen.queryByPlaceholderText('Đang lưu…')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
  expect(refetch).toHaveBeenCalledTimes(1);
});

it('does not infer inactivity when activation lookup fails (AC-119)', () => {
  mocks.activation.mockReturnValue({ isError: true });
  render(<EventTriggerInfo workflowId="workflow-1" versionId="version-1" triggerName="Webhook" />);
  expect(screen.getByRole('alert').textContent).toContain('Không tải được trạng thái kích hoạt');
  expect(screen.queryByText(/Quy trình đang tắt/)).toBeNull();
});

it('does not display a lost stream before a run is selected (AC-120)', () => {
  render(<ExecutionControlBar workflowId="workflow-1" versionId="version-1" versionNumber={1}
    publishedAt="2026-12-21T10:00:00Z" streamState="disconnected"
    hasSelectedExecution={false} isPending={false} onRun={vi.fn()} />);
  expect(screen.queryByText('Đã mất kết nối')).toBeNull();
});

it('labels the current published version without claiming it is active (AC-122)', () => {
  mocks.versions.mockReturnValue({ data: [{ id: 'version-1', versionNumber: 1, publishedAt: execution.startedAt }] });
  mocks.draft.mockReturnValue({ data: { currentPublishedVersion: { id: 'version-1' } } });
  mocks.activation.mockReturnValue({ data: { active: false, versionId: null } });
  render(<VersionHistoryDialog workflowId="workflow-1" open onOpenChange={vi.fn()} onRestoreSuccess={vi.fn()} />);
  expect(screen.queryByText('Đang hoạt động')).toBeNull();
  expect(screen.getByText('Bản phát hành hiện hành')).toBeTruthy();
});
