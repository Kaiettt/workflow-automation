import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useNodesState, useEdgesState, useReactFlow, ReactFlowProvider } from '@xyflow/react';
import type { Node, Edge, Viewport } from '@xyflow/react';
import { DesignerLayout } from '../components/DesignerLayout';
import { VersionHistoryDialog } from '../components/VersionHistoryDialog';
import { useDesignerStore } from '../store/designer.store';
import { PublishValidationDialog } from '../components/PublishValidationDialog';
import {
  WorkflowPublishValidationError,
  type WorkflowValidationIssue,
} from '../models/workflow-validation.model';
import { resolveOutputs, outputOfHandle } from '../utils/node-outputs';
import type { WorkflowTemplate } from '../templates/catalog';
import { useWorkflowDraft } from '../hooks/useWorkflowDraft';
import { useDesignerNodeCatalog } from '../hooks/useDesignerNodeCatalog';
import { useWorkflowMutations } from '../hooks/useWorkflowMutations';
import { useDraftAutoSave } from '../hooks/useDraftAutoSave';
import {
  PublishSuccessDialog,
  type PublishSuccessInfo,
} from '../components/dialogs/PublishSuccessDialog';
import { TemplateReplaceDialog } from '../components/dialogs/TemplateReplaceDialog';
import { Button } from '@/components/ui/button';
import { errorText } from '@/shared/ui/error-copy';

interface DesignerPageProps {
  workflowId?: string;
  onBack?: () => void;
}

const VALIDATION_NODE_CLASS = 'workflow-validation-error';

function readViewport(value: Viewport | undefined): Viewport | undefined {
  if (value && Number.isFinite(value.x) && Number.isFinite(value.y) && Number.isFinite(value.zoom) && value.zoom > 0) {
    return value;
  }
}

function formatPublishActivationWarning(
  versionNumber: number,
  activation: { active?: boolean; error?: string | null },
): string {
  const reason = activation.error
    ? errorText(activation.error).trimEnd().replace(/\.$/, '')
    : 'các bước kích hoạt không nhận được sự kiện';
  return activation.active
    ? `Đã phát hành phiên bản ${versionNumber} nhưng chưa thể nhận sự kiện: ${reason}. Phiên bản trước vẫn tiếp tục xử lý sự kiện. Hãy sửa lỗi rồi phát hành lại.`
    : `Đã phát hành phiên bản ${versionNumber} nhưng quy trình đã bị tắt: ${reason}. Hãy sửa lỗi, phát hành rồi bật lại quy trình.`;
}

function updateValidationHighlights(
  nodes: Node[],
  issues: WorkflowValidationIssue[],
): Node[] {
  const invalidNodeIds = new Set(
    issues.flatMap((issue) => (issue.nodeId ? [issue.nodeId] : [])),
  );
  let changed = false;

  const updatedNodes = nodes.map((node) => {
    const classNames = (node.className ?? '').split(/\s+/).filter(Boolean);
    const hasValidationClass = classNames.includes(VALIDATION_NODE_CLASS);
    const shouldHighlight = invalidNodeIds.has(node.id);

    if (shouldHighlight && !hasValidationClass) {
      classNames.push(VALIDATION_NODE_CLASS);
      changed = true;
    } else if (!shouldHighlight && hasValidationClass) {
      changed = true;
      return {
        ...node,
        className: classNames
          .filter((className) => className !== VALIDATION_NODE_CLASS)
          .join(' '),
      };
    }

    if (shouldHighlight && !hasValidationClass) {
      return { ...node, className: classNames.join(' ') };
    }
    return node;
  });

  return changed ? updatedNodes : nodes;
}

function DesignerPageInner({ workflowId, onBack: propOnBack }: DesignerPageProps & { workflowId: string }) {
  const navigate = useNavigate();
  const onBack = propOnBack || (() => navigate('/workflows'));

  const { setCenter, getNode, setViewport: moveViewport } = useReactFlow();

  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [viewport, setViewport] = useState<Viewport>();
  const [hydrated, setHydrated] = useState(false);

  // React Query hooks for server state
  const { data: draft, isLoading: isDraftLoading } = useWorkflowDraft(workflowId);
  const { data: nodeTypes, isLoading: isNodeTypesLoading, error: nodeTypesError, refetch: refetchNodeTypes } = useDesignerNodeCatalog([...(draft?.definition?.nodes ?? []), ...nodes]);
  const loading = isDraftLoading || Boolean(draft && !hydrated) || isNodeTypesLoading || Boolean(nodeTypesError);

  const { publishWorkflowMutation } = useWorkflowMutations();
  const isPublishing = publishWorkflowMutation.isPending;

  const setValidationIssues = useDesignerStore((state) => state.setValidationIssues);
  const setNodeTypes = useDesignerStore((state) => state.setNodeTypes);

  const { isSaving, forceSave, hasUnsavedChanges, saveFailed } = useDraftAutoSave({
    workflowId,
    nodes,
    edges,
    viewport,
    loading,
    debounceMs: 2000,
  });

  const [publishValidation, setPublishValidation] = useState<{
    message: string;
    issues: WorkflowValidationIssue[];
  } | null>(null);
  const [validationDialogOpen, setValidationDialogOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  // Dialog state replacements for window.confirm
  const [publishSuccessInfo, setPublishSuccessInfo] = useState<PublishSuccessInfo | null>(null);
  const [pendingTemplate, setPendingTemplate] = useState<WorkflowTemplate | null>(null);
  const [applyingTemplate, setApplyingTemplate] = useState(false);
  const draftActionRef = useRef(false);
  const [draftActionPending, setDraftActionPending] = useState(false);

  // Synchronize initial draft definition into React Flow state once per workflowId
  useEffect(() => {
    if (!draft || hydrated) return;
    setHydrated(true);

    if (draft.definition) {
      const rawNodes = (draft.definition.nodes || []) as Node[];
      const safeNodes = rawNodes.map((n, idx) => ({
        ...n,
        position: n.position || { x: 250, y: 100 + idx * 120 },
      }));
      setNodes(safeNodes);
      setEdges(draft.definition.edges || []);
      setViewport(readViewport(draft.definition.viewport));
    }
    if (draft.validationErrors) {
      const issues = draft.validationErrors.issues ?? [];
      setPublishValidation({
        message: draft.validationErrors.message ?? 'Quy trình không hợp lệ.',
        issues,
      });
      setValidationIssues(issues);
      setNodes((currentNodes) => updateValidationHighlights(currentNodes, issues));
    }
  }, [draft, hydrated, setNodes, setEdges, setValidationIssues]);

  // Synchronize node types definition into designer store
  useEffect(() => {
    if (nodeTypes) {
      setNodeTypes(nodeTypes);
    }
  }, [nodeTypes, setNodeTypes]);

  const handleNodeDataChange = useCallback((nodeId: string, data: Record<string, unknown>) => {
    setNodes((nds) =>
      nds.map((n) => {
        if (n.id === nodeId) {
          return { ...n, data };
        }
        return n;
      })
    );
    // A deleted Switch rule takes its connections with it.
    const schema = useDesignerStore.getState().nodeTypes.find((t) => t.key === data.key)?.configSchema;
    const kept = new Set(resolveOutputs(schema, data.config).map((output) => output.key));
    setEdges((eds) => {
      const next = eds.filter((edge) => {
        const output = edge.source === nodeId ? outputOfHandle(edge.sourceHandle) : null;
        return output === null || kept.has(output);
      });
      return next.length === eds.length ? eds : next;
    });
  }, [setNodes, setEdges]);

  const runAfterSave = async (action: () => void | Promise<void>, saveRequired: boolean) => {
    if (draftActionRef.current || applyingTemplate) return;
    draftActionRef.current = true;
    setDraftActionPending(true);
    try {
      if (saveRequired) {
        try {
          await forceSave();
        } catch {
          return; // The save failure is shown alongside the canvas.
        }
      }
      await action();
    } finally {
      draftActionRef.current = false;
      setDraftActionPending(false);
    }
  };

  const handlePublish = () => runAfterSave(async () => {
    setPublishValidation(null);
    setValidationDialogOpen(false);

    try {
      const published = await publishWorkflowMutation.mutateAsync(workflowId);
      setPublishValidation(null);
      setValidationDialogOpen(false);
      useDesignerStore.getState().setValidationIssues([]);
      setNodes((currentNodes) => updateValidationHighlights(currentNodes, []));

      const activation = published.activation;
      if (activation && (activation.error || !activation.active)) {
        setPublishValidation({
          message: formatPublishActivationWarning(published.versionNumber, activation),
          issues: [],
        });
        setValidationDialogOpen(true);
        return;
      }

      setPublishSuccessInfo({
        versionNumber: published.versionNumber,
        isActive: Boolean(published.activation?.active),
      });
    } catch (err: unknown) {
      if (err instanceof WorkflowPublishValidationError) {
        setPublishValidation({ message: err.message, issues: err.issues });
        setValidationDialogOpen(true);
        useDesignerStore.getState().setValidationIssues(err.issues);
        setNodes((currentNodes) =>
          updateValidationHighlights(currentNodes, err.issues),
        );
      } else if (err instanceof Error) {
        setPublishValidation({ message: err.message, issues: [] });
        setValidationDialogOpen(true);
      } else {
        setPublishValidation({ message: String(err), issues: [] });
        setValidationDialogOpen(true);
      }
    }
  }, true);

  const leaveDesigner = (navigateAway: () => void) => {
    void runAfterSave(navigateAway, hasUnsavedChanges || isSaving || saveFailed);
  };
  const viewVersions = () => leaveDesigner(() => navigate(`/workflows/${workflowId}/versions`));

  const handleFocusNode = useCallback(
    (nodeId: string) => {
      setValidationDialogOpen(false);
      useDesignerStore.getState().setSelectedNodeId(nodeId);

      const targetNode = getNode(nodeId) || nodes.find((n) => n.id === nodeId);
      if (targetNode?.position) {
        setCenter(targetNode.position.x + 96, targetNode.position.y + 38, {
          zoom: 1.25,
          duration: 600,
        });
      }
    },
    [getNode, nodes, setCenter],
  );

  const handleRestoreSuccess = useCallback(
    (definition: unknown) => {
      const def = definition as { nodes?: Node[]; edges?: Edge[]; viewport?: Viewport } | null;
      if (def?.nodes) {
        const safeNodes = def.nodes.map((n, idx) => ({
          ...n,
          position: n.position || { x: 250, y: 100 + idx * 120 },
        }));
        setNodes(safeNodes);
      }
      if (def?.edges) setEdges(def.edges);
      const restoredViewport = readViewport(def?.viewport) ?? { x: 0, y: 0, zoom: 1 };
      setViewport(restoredViewport);
      void moveViewport(restoredViewport);
      setPublishValidation(null);
      setValidationDialogOpen(false);
      useDesignerStore.getState().setValidationIssues([]);
      setNodes((currentNodes) => updateValidationHighlights(currentNodes, []));
    },
    [setNodes, setEdges, moveViewport],
  );

  const applyTemplate = useCallback(
    async (template: WorkflowTemplate) => {
      setApplyingTemplate(true);
      try {
        const nextNodes = structuredClone(template.nodes);
        const nextEdges = structuredClone(template.edges);
        setNodes(nextNodes);
        setEdges(nextEdges);
        useDesignerStore.getState().setSelectedNodeId(null);
        await forceSave(nextNodes, nextEdges);
        setPendingTemplate(null);
        return true;
      } catch {
        return false; // Keep the canvas and let the user retry saving.
      } finally {
        setApplyingTemplate(false);
      }
    },
    [forceSave, setNodes, setEdges],
  );

  const handleUseTemplate = useCallback(
    async (template: WorkflowTemplate) => {
      if (nodes.length > 0) {
        setPendingTemplate(template);
        return false;
      }
      return applyTemplate(template);
    },
    [applyTemplate, nodes.length],
  );

  if (nodeTypesError) {
    return <div role="alert" className="flex h-screen flex-col items-center justify-center gap-4">
      <p>Không tải được thông tin loại bước. Vui lòng thử lại để tiếp tục chỉnh sửa.</p>
      <Button onClick={() => { void refetchNodeTypes(); }}>Thử lại</Button>
    </div>;
  }
  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-gray-50">
        <div className="text-xl font-semibold text-gray-600 animate-pulse">Đang tải trình thiết kế…</div>
      </div>
    );
  }

  return (
    <>
      <PublishValidationDialog
        open={validationDialogOpen}
        onOpenChange={setValidationDialogOpen}
        message={publishValidation?.message}
        issues={publishValidation?.issues ?? []}
        nodes={nodes}
        onSelectNode={handleFocusNode}
      />
      <DesignerLayout
        workflowId={workflowId}
        nodes={nodes}
        edges={edges}
        viewport={viewport}
        onViewportChange={setViewport}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        setNodes={setNodes}
        setEdges={setEdges}
        onNodeDataChange={handleNodeDataChange}
        onBack={() => leaveDesigner(onBack)}
        isSaving={isSaving}
        saveFailed={saveFailed}
        hasUnsavedChanges={hasUnsavedChanges}
        draftActionPending={draftActionPending}
        onPublish={handlePublish}
        isPublishing={isPublishing}
        onOpenHistory={() => setHistoryOpen(true)}
        onViewVersions={viewVersions}
        validationIssuesCount={
          publishValidation
            ? Math.max(publishValidation.issues.length, publishValidation.message ? 1 : 0)
            : 0
        }
        onOpenValidation={() => setValidationDialogOpen(true)}
        onUseTemplate={handleUseTemplate}
      />
      <VersionHistoryDialog
        workflowId={workflowId}
        open={historyOpen}
        onOpenChange={setHistoryOpen}
        onRestoreSuccess={handleRestoreSuccess}
      />

      <PublishSuccessDialog
        info={publishSuccessInfo}
        onClose={() => setPublishSuccessInfo(null)}
        onViewVersions={() => {
          setPublishSuccessInfo(null);
          viewVersions();
        }}
      />

      <TemplateReplaceDialog
        template={pendingTemplate}
        loading={applyingTemplate}
        onClose={() => {
          if (!applyingTemplate) setPendingTemplate(null);
        }}
        onConfirm={(template) => void applyTemplate(template)}
      />
    </>
  );
}

export function DesignerPage(props: DesignerPageProps) {
  const params = useParams<{ workflowId: string }>();
  const workflowId = props.workflowId || params.workflowId || '';
  return (
    <ReactFlowProvider key={workflowId}>
      <DesignerPageInner {...props} workflowId={workflowId} />
    </ReactFlowProvider>
  );
}
