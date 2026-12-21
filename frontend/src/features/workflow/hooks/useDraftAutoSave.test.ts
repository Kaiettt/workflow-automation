import { renderHook, act } from '@testing-library/react';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { useDraftAutoSave } from './useDraftAutoSave';
import { useWorkflowMutations } from './useWorkflowMutations';
import type { Node, Edge } from '@xyflow/react';

vi.mock('./useWorkflowMutations', () => ({
  useWorkflowMutations: vi.fn(),
}));

describe('useDraftAutoSave', () => {
  const mockMutateAsync = vi.fn().mockResolvedValue({});

  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    vi.mocked(useWorkflowMutations).mockReturnValue({
      saveDraftMutation: { mutateAsync: mockMutateAsync },
    } as unknown as ReturnType<typeof useWorkflowMutations>);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const sampleNodes: Node[] = [{ id: 'n1', position: { x: 0, y: 0 }, data: {} }];
  const sampleEdges: Edge[] = [];

  it('saves a move or zoom even if nodes and edges did not change (AC-106)', async () => {
    const { rerender } = renderHook(
      ({ viewport }) => useDraftAutoSave({
        workflowId: 'wf-1', nodes: sampleNodes, edges: sampleEdges, viewport, debounceMs: 50,
      }),
      { initialProps: { viewport: { x: 0, y: 0, zoom: 1 } } },
    );
    const viewport = { x: 30, y: -40, zoom: 2 };
    rerender({ viewport });
    await act(async () => { await vi.advanceTimersByTimeAsync(50); });
    expect(mockMutateAsync).toHaveBeenCalledWith({
      id: 'wf-1', definition: { nodes: sampleNodes, edges: sampleEdges, viewport },
    });
  });

  it('M04 preserves merge ports when saving a draft', async () => {
    const { rerender } = renderHook(
      ({ edges }) => useDraftAutoSave({ workflowId: 'wf-1', nodes: sampleNodes, edges, loading: false, debounceMs: 50 }),
      { initialProps: { edges: sampleEdges } },
    );
    const edges = ['right', 'left'].map((port) => ({
      id: port, source: 'source-' + port, target: 'merge', targetHandle: port,
    }));
    rerender({ edges });
    await act(async () => { await vi.advanceTimersByTimeAsync(100); });
    expect(JSON.stringify(mockMutateAsync.mock.calls[0])).toContain(JSON.stringify(edges));
  });

  it('does not trigger save on initial load', () => {
    renderHook(() =>
      useDraftAutoSave({
        workflowId: 'wf-1',
        nodes: sampleNodes,
        edges: sampleEdges,
        loading: false,
      }),
    );

    vi.advanceTimersByTime(3000);
    expect(mockMutateAsync).not.toHaveBeenCalled();
  });

  it('triggers debounced save when nodes/edges change after first load', () => {
    const { rerender } = renderHook(
      ({ nodes }) =>
        useDraftAutoSave({
          workflowId: 'wf-1',
          nodes,
          edges: sampleEdges,
          loading: false,
          debounceMs: 2000,
        }),
      { initialProps: { nodes: sampleNodes } },
    );

    // Initial load passes
    vi.advanceTimersByTime(100);

    // Update nodes
    const updatedNodes: Node[] = [
      { id: 'n1', position: { x: 10, y: 10 }, data: {} },
    ];
    rerender({ nodes: updatedNodes });

    // Should not save immediately
    expect(mockMutateAsync).not.toHaveBeenCalled();

    // Advance 1900ms (not yet 2000ms)
    vi.advanceTimersByTime(1900);
    expect(mockMutateAsync).not.toHaveBeenCalled();

    // Advance remaining 200ms
    vi.advanceTimersByTime(200);
    expect(mockMutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'wf-1',
        definition: expect.objectContaining({
          nodes: updatedNodes,
        }),
      }),
    );
  });

  it('immediately triggers save on forceSave', async () => {
    const { result } = renderHook(() =>
      useDraftAutoSave({
        workflowId: 'wf-1',
        nodes: sampleNodes,
        edges: sampleEdges,
        loading: false,
      }),
    );

    await act(async () => {
      await result.current.forceSave();
    });

    expect(mockMutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'wf-1',
        definition: expect.objectContaining({
          nodes: sampleNodes,
        }),
      }),
    );
  });

  it('waits for an identical autosave already in flight before leaving (AC-113)', async () => {
    let finishSave!: () => void;
    mockMutateAsync.mockImplementationOnce(() => new Promise<void>((resolve) => { finishSave = resolve; }));
    const { result, rerender } = renderHook(
      ({ nodes }) => useDraftAutoSave({ workflowId: 'wf-1', nodes, edges: sampleEdges, debounceMs: 50 }),
      { initialProps: { nodes: sampleNodes } },
    );
    rerender({ nodes: [...sampleNodes] });
    await act(async () => { await vi.advanceTimersByTimeAsync(50); });

    await act(async () => {
      const flush = result.current.forceSave();
      finishSave();
      await flush;
    });

    expect(mockMutateAsync).toHaveBeenCalledTimes(1);
    expect(result.current.hasUnsavedChanges).toBe(false);
  });

  it('serializes and coalesces slow in-flight saves so newer node edits are not overwritten', async () => {
    let resolveFirstSave!: () => void;
    mockMutateAsync
      .mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            resolveFirstSave = resolve;
          }),
      )
      .mockResolvedValueOnce({});

    const { rerender } = renderHook(
      ({ nodes }) =>
        useDraftAutoSave({
          workflowId: 'wf-1',
          nodes,
          edges: sampleEdges,
          loading: false,
          debounceMs: 2000,
        }),
      { initialProps: { nodes: sampleNodes } },
    );

    const twoNodes: Node[] = [...sampleNodes, { id: 'n2', position: { x: 10, y: 10 }, data: {} }];
    rerender({ nodes: twoNodes });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    expect(mockMutateAsync).toHaveBeenCalledTimes(1);

    // While first save is still in-flight, user adds n3 and debounce fires
    const threeNodes: Node[] = [...twoNodes, { id: 'n3', position: { x: 20, y: 20 }, data: {} }];
    rerender({ nodes: threeNodes });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    // Must not start a concurrent second save while first is in-flight
    expect(mockMutateAsync).toHaveBeenCalledTimes(1);

    // Finish first save -> queued latest snapshot runs next
    await act(async () => {
      resolveFirstSave();
      await Promise.resolve();
    });

    expect(mockMutateAsync).toHaveBeenCalledTimes(2);
    expect(mockMutateAsync).toHaveBeenLastCalledWith(
      expect.objectContaining({
        id: 'wf-1',
        definition: expect.objectContaining({
          nodes: threeNodes,
        }),
      }),
    );
  });
});

