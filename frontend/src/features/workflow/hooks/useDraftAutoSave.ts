import { useEffect, useRef, useCallback } from 'react';
import type { Node, Edge } from '@xyflow/react';
import { useDesignerStore } from '../store/designer.store';
import { useWorkflowMutations } from './useWorkflowMutations';

export interface UseDraftAutoSaveOptions {
  workflowId: string;
  nodes: Node[];
  edges: Edge[];
  loading?: boolean;
  debounceMs?: number;
}

export function useDraftAutoSave({
  workflowId,
  nodes,
  edges,
  loading = false,
  debounceMs = 2000,
}: UseDraftAutoSaveOptions) {
  const { saveDraftMutation } = useWorkflowMutations();
  const setIsSaving = useDesignerStore((state) => state.setIsSaving);
  const isSaving = useDesignerStore((state) => state.isSaving);

  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isFirstLoad = useRef(true);
  const inFlightSaveRef = useRef<Promise<void> | null>(null);
  const pendingSnapshotRef = useRef<{ nodes: Node[]; edges: Edge[] } | null>(null);
  const mutateAsyncRef = useRef(saveDraftMutation.mutateAsync);

  useEffect(() => {
    mutateAsyncRef.current = saveDraftMutation.mutateAsync;
  }, [saveDraftMutation.mutateAsync]);

  const saveDraft = useCallback(
    async (currentNodes: Node[], currentEdges: Edge[]) => {
      if (!workflowId) return;

      if (inFlightSaveRef.current) {
        pendingSnapshotRef.current = { nodes: currentNodes, edges: currentEdges };
        await inFlightSaveRef.current;
        return;
      }

      const runSave = async (initialNodes: Node[], initialEdges: Edge[]) => {
        setIsSaving(true);
        let nextNodes = initialNodes;
        let nextEdges = initialEdges;

        try {
          while (true) {
            try {
              const definition = {
                nodes: nextNodes,
                edges: nextEdges,
                viewport: { x: 0, y: 0, zoom: 1 },
              };
              await mutateAsyncRef.current({ id: workflowId, definition });
            } catch (error) {
              console.error('Failed to save draft', error);
            }

            const queued = pendingSnapshotRef.current;
            if (!queued) break;
            pendingSnapshotRef.current = null;
            nextNodes = queued.nodes;
            nextEdges = queued.edges;
          }
        } finally {
          inFlightSaveRef.current = null;
          setIsSaving(false);
        }
      };

      const promise = runSave(currentNodes, currentEdges);
      inFlightSaveRef.current = promise;
      await promise;
    },
    [workflowId, setIsSaving],
  );

  const forceSave = useCallback(
    async (overrideNodes?: Node[], overrideEdges?: Edge[]) => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
        saveTimeoutRef.current = null;
      }
      await saveDraft(overrideNodes ?? nodes, overrideEdges ?? edges);
    },
    [nodes, edges, saveDraft],
  );

  useEffect(() => {
    if (loading) return;
    if (isFirstLoad.current) {
      isFirstLoad.current = false;
      return;
    }

    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    saveTimeoutRef.current = setTimeout(() => {
      void saveDraft(nodes, edges);
    }, debounceMs);

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [nodes, edges, loading, debounceMs, saveDraft]);

  return {
    isSaving,
    forceSave,
    saveDraft,
  };
}
