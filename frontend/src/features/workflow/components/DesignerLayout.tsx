import { useState } from 'react';
import { Sidebar } from './Sidebar';
import { PropertiesPanel } from './PropertiesPanel';
import { ActiveToggle } from './ActiveToggle';
import { Canvas } from './Canvas';
import { TemplateGalleryDialog } from './TemplateGalleryDialog';
import type { WorkflowTemplate } from '../templates/catalog';
import { useDesignerStore } from '../store/designer.store';
import { Button } from '@/components/ui/button';
import { History, ArrowLeft, GitBranch, AlertCircle, Loader2 } from 'lucide-react';
import type { Node, Edge, OnNodesChange, OnEdgesChange, Viewport } from '@xyflow/react';

interface DesignerLayoutProps {
  workflowId: string;
  nodes: Node[];
  edges: Edge[];
  viewport?: Viewport;
  onViewportChange: (viewport: Viewport) => void;
  onNodesChange: OnNodesChange;
  onEdgesChange: OnEdgesChange;
  setNodes: React.Dispatch<React.SetStateAction<Node[]>>;
  setEdges: React.Dispatch<React.SetStateAction<Edge[]>>;
  onNodeDataChange: (nodeId: string, data: Record<string, unknown>) => void;
  onBack: () => void;
  isSaving: boolean;
  saveFailed: boolean;
  hasUnsavedChanges: boolean;
  draftActionPending: boolean;
  onPublish: () => void;
  isPublishing: boolean;
  onOpenHistory?: () => void;
  onViewVersions?: () => void;
  validationIssuesCount?: number;
  onOpenValidation?: () => void;
  onUseTemplate: (template: WorkflowTemplate) => Promise<boolean>;
}

export function DesignerLayout({
  workflowId,
  nodes,
  edges,
  viewport,
  onViewportChange,
  onNodesChange,
  onEdgesChange,
  setNodes,
  setEdges,
  onNodeDataChange,
  onBack,
  isSaving,
  saveFailed,
  hasUnsavedChanges,
  draftActionPending,
  onPublish,
  isPublishing,
  onOpenHistory,
  onViewVersions,
  validationIssuesCount,
  onOpenValidation,
  onUseTemplate,
}: DesignerLayoutProps) {
  const setSelectedNodeId = useDesignerStore((state) => state.setSelectedNodeId);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [usingTemplate, setUsingTemplate] = useState(false);

  const handleUseTemplate = async (template: WorkflowTemplate) => {
    setUsingTemplate(true);
    try {
      if (await onUseTemplate(template)) setTemplatesOpen(false);
    } finally {
      setUsingTemplate(false);
    }
  };

  // Removes the node together with the edges attached to it.
  const handleDeleteNode = (nodeId: string) => {
    setNodes((nds) => nds.filter((node) => node.id !== nodeId));
    setEdges((eds) => eds.filter((edge) => edge.source !== nodeId && edge.target !== nodeId));
    setSelectedNodeId(null);
  };

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-gray-50">
      <header className="h-14 border-b border-gray-200 bg-white px-4 flex items-center justify-between shadow-sm z-20">
        <div className="flex items-center gap-3">
          <Button 
            variant="ghost" 
            size="sm"
            onClick={onBack}
            disabled={draftActionPending}
            className="text-muted-foreground hover:text-foreground gap-1.5"
          >
            <ArrowLeft className="size-4" />
            Quay lại
          </Button>
          <div className="h-4 w-px bg-border" />
          <h1 className="font-semibold text-foreground text-base">Trình thiết kế quy trình</h1>
        </div>
        <div className="flex items-center gap-3">
          {Boolean(validationIssuesCount) && (
            <Button
              variant="outline"
              size="sm"
              onClick={onOpenValidation}
              className="gap-1.5 text-xs font-semibold text-rose-600 border-rose-300 bg-rose-50 hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/40 animate-in fade-in"
            >
              <AlertCircle className="size-3.5 text-rose-500" />
              <span>Lỗi</span>
              <span className="rounded-full bg-rose-200/80 px-1.5 py-0.2 text-[10px] text-rose-700">
                {validationIssuesCount}
              </span>
            </Button>
          )}

          <ActiveToggle workflowId={workflowId} />
          <div className="h-4 w-px bg-border" />
          {isSaving ? (
            <span className="text-xs text-muted-foreground italic">Đang lưu…</span>
          ) : saveFailed ? (
            <span role="alert" className="text-xs text-destructive">Không lưu được bản nháp. Vui lòng thử lại.</span>
          ) : hasUnsavedChanges ? (
            <span className="text-xs text-muted-foreground">Thay đổi chưa lưu</span>
          ) : (
            <span className="text-xs text-emerald-600 font-medium">Đã lưu bản nháp</span>
          )}
          {onOpenHistory && (
            <Button
              variant="outline"
              size="sm"
              onClick={onOpenHistory}
              disabled={draftActionPending}
              className="gap-1.5 text-xs"
            >
              <History className="size-3.5" />
              Lịch sử phiên bản
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => setTemplatesOpen(true)} disabled={draftActionPending} className="text-xs">
            Quy trình mẫu
          </Button>
          {onViewVersions && (
            <Button
              variant="outline"
              size="sm"
              onClick={onViewVersions}
              disabled={draftActionPending}
              className="gap-1.5 text-xs text-primary border-primary/20 hover:bg-primary/5"
            >
              <GitBranch className="size-3.5" />
              Xem và chạy phiên bản
            </Button>
          )}
          <Button
            variant="default"
            size="sm"
            onClick={onPublish}
            disabled={isPublishing || isSaving || draftActionPending}
            className="gap-1.5 text-xs font-medium"
          >
            {isPublishing && <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />}
            {isPublishing ? 'Đang phát hành…' : 'Phát hành'}
          </Button>
        </div>
      </header>
      
      <main className="flex-1 flex overflow-hidden relative" inert={draftActionPending}>
        <Sidebar />
        <Canvas 
          nodes={nodes} 
          edges={edges} 
          viewport={viewport}
          onViewportChange={onViewportChange}
          onNodesChange={onNodesChange} 
          onEdgesChange={onEdgesChange} 
          setNodes={setNodes} 
          setEdges={setEdges} 
        />
        <PropertiesPanel
          workflowId={workflowId}
          nodes={nodes}
          onNodeDataChange={onNodeDataChange}
          onDeleteNode={handleDeleteNode}
        />
      </main>
      <TemplateGalleryDialog open={templatesOpen} onOpenChange={setTemplatesOpen} onSelect={(template) => void handleUseTemplate(template)} busy={usingTemplate} />
    </div>
  );
}
