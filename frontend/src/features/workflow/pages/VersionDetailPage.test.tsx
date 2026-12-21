import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { Edge, Node } from '@xyflow/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { executionApi } from '../api/execution.api';
import { workflowApi } from '../api/workflow.api';
import { workflowVersionApi } from '../api/workflow-version.api';
import type { ExecutionCanvasNodeData } from '../components/canvas/ExecutionCanvasNode';
import { createDeferred } from '../test-utils/deferred';
import type { ExecutionHistoryPage, ExecutionResult } from '../types/execution.types';
import { VersionDetailPage } from './VersionDetailPage';

vi.mock('@xyflow/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@xyflow/react')>()),
  ReactFlow: ({ nodes, edges }: { nodes: Node<ExecutionCanvasNodeData>[]; edges: Edge[] }) => (
    <div aria-label="Canvas">
      {nodes.map((node) => <span key={node.id}>{node.id} {node.data.status}</span>)}
      {edges.map((edge) => (
        <span key={edge.id} data-testid={edge.id} data-animated={String(edge.animated)}
          data-stroke={edge.style?.stroke} />
      ))}
    </div>
  ),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const startedAt = '2026-11-08T10:00:00.000Z';
const firstExecution: ExecutionResult = {
  id: 'first',
  workflowId: 'workflow',
  workflowVersionId: 'version',
  status: 'RUNNING',
  startedAt,
};
const secondExecution: ExecutionResult = { ...firstExecution, id: 'second' };

function renderVersionDetail() {
  vi.spyOn(workflowVersionApi, 'getVersion').mockResolvedValue({
    id: 'version',
    workflowId: 'workflow',
    versionNumber: 1,
    publishedAt: startedAt,
    publishedById: 'owner',
    definition: {
      nodes: [{ id: 'a' }, { id: 'b' }],
      edges: [{ id: 'a-to-b', source: 'a', target: 'b' }],
    },
  });
  vi.spyOn(workflowApi, 'getNodeTypes').mockResolvedValue([]);
  const streams = new Map<string, ReadableStreamDefaultController<Uint8Array>>();
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (resource) =>
    new Response(new ReadableStream<Uint8Array>({
      start(controller) {
        streams.set(new URL(String(resource)).pathname, controller);
      },
    })),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/workflow/version?execution=first']}>
        <Routes>
          <Route path="/:workflowId/:versionId" element={<VersionDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { client, streams };
}

it('reports a failed history request and retries on demand (AC-121)', async () => {
  vi.spyOn(executionApi, 'getExecution').mockResolvedValue(firstExecution);
  const list = vi.spyOn(executionApi, 'listExecutions')
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValue({ items: [firstExecution], nextCursor: null });
  renderVersionDetail();
  expect(await screen.findByText('Không tải được lịch sử lượt chạy.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Tải lại lịch sử' }));
  await waitFor(() => expect(list).toHaveBeenCalledTimes(2));
  expect(await screen.findByRole('button', { name: /Lượt chạy first/ })).toBeTruthy();
});

it('applies status and queue-time filters from the version page (AC-109, AC-110)', async () => {
  const failed: ExecutionResult = { ...secondExecution, status: 'FAILED' };
  vi.spyOn(executionApi, 'getExecution').mockResolvedValue(firstExecution);
  const list = vi.spyOn(executionApi, 'listExecutions').mockImplementation(({ status }) => Promise.resolve({
    items: status ? [failed] : [firstExecution, failed],
    nextCursor: null,
  }));
  renderVersionDetail();
  const form = within(await screen.findByRole('form', { name: 'Lọc lịch sử chạy' }));
  await screen.findByRole('button', { name: /Lượt chạy first/ });

  const from = '2026-11-07T09:00';
  const to = '2026-11-09T09:00';
  fireEvent.change(form.getByRole('combobox', { name: 'Trạng thái lượt chạy' }), { target: { value: 'FAILED' } });
  fireEvent.change(form.getByLabelText('Vào hàng đợi từ'), { target: { value: from } });
  fireEvent.change(form.getByLabelText('Vào hàng đợi trước'), { target: { value: to } });
  fireEvent.click(form.getByRole('button', { name: 'Áp dụng' }));

  expect(await screen.findByRole('button', { name: 'Lượt chạy second, Thất bại' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: /Lượt chạy first/ })).toBeNull();
  expect(list).toHaveBeenLastCalledWith({
    workflowId: 'workflow', workflowVersionId: 'version', status: 'FAILED',
    from: new Date(from).toISOString(), to: new Date(to).toISOString(),
  });
});

it('clears the prior node and edge state while loading a selected execution', async () => {
  const first: ExecutionResult = {
    ...firstExecution,
    nodeLogs: [{
      nodeId: 'a',
      nodeKey: 'trigger.manual',
      status: 'SUCCESS',
      startedAt,
      durationMs: 42,
      input: null,
      output: null,
    }],
  };
  const second: ExecutionResult = {
    ...first,
    id: 'second',
    status: 'FAILED',
    nodeLogs: first.nodeLogs?.map((log) => ({ ...log, nodeId: 'b', status: 'FAILED' })),
  };
  const pending = createDeferred<ExecutionResult>();
  vi.spyOn(executionApi, 'getExecution').mockImplementation((id) =>
    id === 'first' ? Promise.resolve(first) : pending.promise,
  );
  vi.spyOn(executionApi, 'listExecutions').mockResolvedValue({
    items: [first, second], nextCursor: null,
  });
  const { client, streams } = renderVersionDetail();

  const canvas = within(await screen.findByLabelText('Canvas'));
  expect(await canvas.findByText('a success')).toBeTruthy();
  expect(canvas.getByTestId('a-to-b').dataset.animated).toBe('true');

  const stream = streams.get('/api/executions/first/events');
  if (!stream) throw new Error('The first execution stream did not connect');
  const liveEvent = {
    executionId: 'first', nodeId: 'b', nodeKey: 'logic.filter',
    ts: '2026-11-08T10:00:01.000Z',
  };
  await act(async () => stream.enqueue(new TextEncoder().encode(
    `event: node.started\ndata: ${JSON.stringify(liveEvent)}\n\n`,
  )));
  expect(await canvas.findByText('b running')).toBeTruthy();
  expect(within(screen.getByTestId('node-log-row-b')).getByText('Đang chạy')).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Lượt chạy second, Thất bại' }));
  expect(canvas.getByText('a idle')).toBeTruthy();
  expect(canvas.getByText('b idle')).toBeTruthy();
  expect(canvas.getByTestId('a-to-b').dataset.animated).toBe('false');
  expect(canvas.getByTestId('a-to-b').dataset.stroke).toBe('#94a3b8');

  await act(async () => pending.resolve(second));
  expect(await canvas.findByText('b failed')).toBeTruthy();
  expect(canvas.getByTestId('a-to-b').dataset.stroke).toBe('#f43f5e');
  expect(screen.getByTestId('node-log-row-b')).toBeTruthy();
  expect(screen.queryByTestId('node-log-row-a')).toBeNull();

  await act(async () => {
    await client.refetchQueries({ queryKey: ['execution', 'second'] });
  });
  expect(canvas.getByText('a idle')).toBeTruthy();
  expect(canvas.getByText('b failed')).toBeTruthy();
  expect(canvas.getByTestId('a-to-b').dataset.stroke).toBe('#f43f5e');
});

it.each(['SSE', 'the detail API'])(
  'updates the matching history row when %s reports a failure',
  async (source) => {
    const getExecution = vi.spyOn(executionApi, 'getExecution').mockResolvedValue(firstExecution);
    vi.spyOn(executionApi, 'listExecutions').mockResolvedValue({
      items: [firstExecution, secondExecution],
      nextCursor: null,
    });
    const { client, streams } = renderVersionDetail();

    const statusCard = (await screen.findByText('Trạng thái chung')).parentElement;
    if (!statusCard) throw new Error('The overall status card is missing');
    const overallStatus = within(statusCard);
    expect(overallStatus.getByText('Đang chạy')).toBeTruthy();
    await screen.findByRole('button', { name: 'Lượt chạy first, Đang chạy' });

    if (source === 'SSE') {
      const stream = streams.get('/api/executions/first/events');
      if (!stream) throw new Error('The first execution stream did not connect');
      const event = { executionId: 'first', ts: '2026-11-08T10:00:01.000Z' };
      await act(async () => {
        stream.enqueue(new TextEncoder().encode(
          `event: execution.failed\ndata: ${JSON.stringify(event)}\n\n`,
        ));
      });
    } else {
      getExecution.mockResolvedValue({ ...firstExecution, status: 'FAILED' });
      await act(async () => {
        await client.refetchQueries({ queryKey: ['execution', 'first'] });
      });
    }

    expect(await overallStatus.findByText('Thất bại')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Lượt chạy first, Thất bại' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Lượt chạy second, Đang chạy' })).toBeTruthy();
  },
);

it('keeps the failed history status after switching executions and receiving an earlier response', async () => {
  const getExecution = vi.spyOn(executionApi, 'getExecution').mockImplementation(async (id) =>
    id === firstExecution.id ? firstExecution : secondExecution,
  );
  const listExecutions = vi.spyOn(executionApi, 'listExecutions').mockResolvedValue({
    items: [firstExecution, secondExecution],
    nextCursor: null,
  });
  const { client } = renderVersionDetail();
  await screen.findByText('Trạng thái chung');
  await screen.findByRole('button', { name: 'Lượt chạy first, Đang chạy' });

  const historyRequested = createDeferred<void>();
  const earlierHistory = createDeferred<ExecutionHistoryPage>();
  listExecutions.mockImplementationOnce(() => {
    historyRequested.resolve();
    return earlierHistory.promise;
  });
  const refreshHistory = client.refetchQueries({
    queryKey: ['execution-history', 'workflow', 'version'],
  });
  await historyRequested.promise;

  getExecution.mockResolvedValueOnce({ ...firstExecution, status: 'FAILED' });
  await act(async () => {
    await client.refetchQueries({ queryKey: ['execution', 'first'] });
  });
  await screen.findByRole('button', { name: 'Lượt chạy first, Thất bại' });

  fireEvent.click(screen.getByRole('button', { name: 'Lượt chạy second, Đang chạy' }));
  await screen.findByRole('button', { name: 'Lượt chạy second, Đang chạy', pressed: true });
  expect(screen.getByRole('button', { name: 'Lượt chạy first, Thất bại' })).toBeTruthy();

  await act(async () => {
    earlierHistory.resolve({
      items: [firstExecution, secondExecution, { ...firstExecution, id: 'third', status: 'SUCCESS' }],
      nextCursor: null,
    });
    await refreshHistory;
  });

  await screen.findByRole('button', { name: 'Lượt chạy third, Thành công' });
  expect(screen.getByRole('button', { name: 'Lượt chạy first, Thất bại' })).toBeTruthy();
});
