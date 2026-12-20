import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ExecutionControlBar } from './ExecutionControlBar';

describe('ExecutionControlBar', () => {
  afterEach(cleanup);

  it('shows schedule status alongside Run version button when workflow has a schedule trigger (SCN-08)', () => {
    const onRun = vi.fn();
    render(
      <ExecutionControlBar
        workflowId="wf-1"
        versionId="ver-1"
        versionNumber={1}
        publishedAt="2026-12-05T09:00:00.000Z"
        streamState="connected"
        hasSelectedExecution={false}
        isPending={false}
        onRun={onRun}
        hasScheduleTrigger={true}
      />,
    );

    expect(screen.getByText(/Chạy theo lịch/i)).toBeTruthy();
    const runBtn = screen.getByRole('button', { name: /Chạy phiên bản/i });
    expect(runBtn).toBeTruthy();
    fireEvent.click(runBtn);
    expect(onRun).toHaveBeenCalledTimes(1);
  });
});
