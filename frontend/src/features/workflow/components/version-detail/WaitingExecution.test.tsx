import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, fireEvent, screen, waitFor } from '@testing-library/react';
import { it, vi, expect } from 'vitest';
import { WaitingExecution } from './WaitingExecution';
import { executionService } from '../../services/execution.service';

vi.mock('../../services/execution.service', () => ({
  executionService: { cancelWait: vi.fn().mockResolvedValue(undefined) },
}));

it('W04 shows the scheduled time and cancels the selected run', async () => {
  const wakeAt = '2030-01-01T10:00:00Z';
  const client = new QueryClient();
  const { container } = render(
    <QueryClientProvider client={client}>
      <WaitingExecution execution={{ id: 'run', workflowId: 'wf', workflowVersionId: 'v', status: 'WAITING', startedAt: null, wakeAt }} />
    </QueryClientProvider>,
  );
  expect(container.querySelector('time')?.dateTime).toBe(wakeAt);
  fireEvent.click(screen.getByRole('button', { name: 'Hủy lượt chạy' }));
  await waitFor(() => expect(executionService.cancelWait).toHaveBeenCalledWith('run'));
  client.clear();
});
