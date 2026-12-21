import { useEffect, useRef, useCallback, useState } from 'react';
import type { Node, Edge, Viewport } from '@xyflow/react';
import { useDesignerStore } from '../store/designer.store';
import { useWorkflowMutations } from './useWorkflowMutations';

export interface UseDraftAutoSaveOptions {
  workflowId: string;
  nodes: Node[];
  edges: Edge[];
  viewport?: Viewport;
  loading?: boolean;
  debounceMs?: number;
}

const DEFAULT_VIEWPORT: Viewport = { x: 0, y: 0, zoom: 1 };

interface DraftSnapshot {
  nodes: Node[];
  edges: Edge[];
  viewport: Viewport;
}

function isSameSnapshot(a: DraftSnapshot | null, b: DraftSnapshot): boolean {
  return a?.nodes === b.nodes && a.edges === b.edges && a.viewport === b.viewport;
}

export function useDraftAutoSave({
  workflowId,
  nodes,
  edges,
  viewport = DEFAULT_VIEWPORT,
  loading = false,
  debounceMs = 2000,
}: UseDraftAutoSaveOptions) {
  const { saveDraftMutation } = useWorkflowMutations();
  const setIsSaving = useDesignerStore((state) => state.setIsSaving);
  const isSaving = useDesignerStore((state) => state.isSaving);
  const [lastSaved, setLastSaved] = useState<DraftSnapshot | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);

  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isFirstLoad = useRef(true);
  const inFlightSaveRef = useRef<Promise<void> | null>(null);
  const savingSnapshotRef = useRef<DraftSnapshot | null>(null);
  const pendingSnapshotRef = useRef<DraftSnapshot | null>(null);
  const mutateAsyncRef = useRef(saveDraftMutation.mutateAsync);

  useEffect(() => {
    mutateAsyncRef.current = saveDraftMutation.mutateAsync;
  }, [saveDraftMutation.mutateAsync]);

  const saveDraft = useCallback(
    async (currentNodes: Node[], currentEdges: Edge[]) => {
      if (!workflowId) return;
      const snapshot = { nodes: currentNodes, edges: currentEdges, viewport };

      if (inFlightSaveRef.current) {
        if (!isSameSnapshot(pendingSnapshotRef.current ?? savingSnapshotRef.current, snapshot)) {
          pendingSnapshotRef.current = snapshot;
        }
        await inFlightSaveRef.current;
        return;
      }

      const runSave = async (initialSnapshot: DraftSnapshot) => {
        setIsSaving(true);
        let definition = initialSnapshot;

        try {
          while (true) {
            savingSnapshotRef.current = definition;
            try {
              await mutateAsyncRef.current({ id: workflowId, definition });
              setLastSaved(definition);
              setSaveFailed(false);
            } catch (error) {
              if (!pendingSnapshotRef.current) {
                setSaveFailed(true);
                throw error;
              }
            }

            const queued = pendingSnapshotRef.current;
            if (!queued) break;
            pendingSnapshotRef.current = null;
            definition = queued;
          }
        } finally {
          inFlightSaveRef.current = null;
          savingSnapshotRef.current = null;
          setIsSaving(false);
        }
      };

      const promise = runSave(snapshot);
      inFlightSaveRef.current = promise;
      await promise;
    },
    [workflowId, setIsSaving, viewport],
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
      setLastSaved({ nodes, edges, viewport });
      return;
    }

    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    saveTimeoutRef.current = setTimeout(() => {
      saveTimeoutRef.current = null;
      // saveDraft already exposes failed autosaves to the designer.
      void saveDraft(nodes, edges).catch(() => undefined);
    }, debounceMs);

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [nodes, edges, viewport, loading, debounceMs, saveDraft]);

  return {
    isSaving,
    saveFailed,
    hasUnsavedChanges: lastSaved !== null && !isSameSnapshot(lastSaved, { nodes, edges, viewport }),
    forceSave,
    saveDraft,
  };
}
