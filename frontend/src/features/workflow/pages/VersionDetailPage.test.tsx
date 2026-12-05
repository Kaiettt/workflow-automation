import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { Edge, Node } from '@xyflow/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { executionApi } from '../api/execution.api';
import { workflowApi } from '../api/workflow.api';
import { workflowVersionApi } from '../api/workflow-version.api';
import type { ExecutionCanvasNodeData } from '../components/canvas/ExecutionCanvasNode';
import { createDeferred } from '../test-utils/deferred';
import type { ExecutionResult } from '../types/execution.types';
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

it('clears the prior node and edge state while loading a selected execution', async () => {
  const startedAt = '2026-11-08T10:00:00.000Z';
  const first: ExecutionResult = {
    id: 'first',
    workflowId: 'workflow',
    workflowVersionId: 'version',
    status: 'RUNNING',
    startedAt,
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
  expect(within(screen.getByTestId('node-log-row-b')).getByText('RUNNING')).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Execution second, FAILED' }));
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
