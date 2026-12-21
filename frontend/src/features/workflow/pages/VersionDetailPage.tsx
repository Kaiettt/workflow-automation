import React, { useMemo, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useNodesState, useEdgesState } from '@xyflow/react';
import type { Node, Edge } from '@xyflow/react';
import { AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

import { useWorkflowVersion } from '../hooks/useWorkflowVersions';
import { useNodeTypes } from '../hooks/useWorkflowDraft';
import { useExecutionMonitor } from '../hooks/useExecutionMonitor';
import { ExecutionHistoryList } from '../components/ExecutionHistoryList';
import { ExecutionHistoryFilterBar } from '../components/ExecutionHistoryFilterBar';
import type { ExecutionHistoryFilters } from '../types/execution.types';
import { mapExecutionNodeStates } from '../utils/execution-view.util';
import { triggerService } from '../services/trigger.service';
import type { ExecutionCanvasNodeData } from '../components/canvas/ExecutionCanvasNode';
import {
  mapDefinitionNodeToRunner,
  type RawDefinitionNode,
} from '../utils/version-canvas.util';

import { VersionHeader } from '../components/version-detail/VersionHeader';
import { ExecutionControlBar } from '../components/version-detail/ExecutionControlBar';
import { ExecutionResultStats } from '../components/version-detail/ExecutionResultStats';
import { VersionCanvas } from '../components/version-detail/VersionCanvas';
import { ExecutionNodeLogTable } from '../components/version-detail/ExecutionNodeLogTable';
import { VersionStructureCard } from '../components/version-detail/VersionStructureCard';

export const VersionDetailPage: React.FC = () => {
  const { workflowId = '', versionId = '' } = useParams<{
    workflowId: string;
    versionId: string;
  }>();

  const {
    data: version,
    isLoading,
    isError,
    refetch,
  } = useWorkflowVersion(workflowId, versionId);

  const [nodes, setNodes, onNodesChange] = useNodesState<Node<ExecutionCanvasNodeData>>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [historyFilters, setHistoryFilters] = useState<ExecutionHistoryFilters>();

  const {
    selectedExecutionId,
    selectExecution,
    executionResult,
    executionError,
    executionHistory,
    executionHistoryError,
    retryExecutionHistory,
    streamState,
    isPending,
    startExecutionError,
    handleRun,
  } = useExecutionMonitor({
    workflowId,
    versionId,
    historyFilters,
  });

  const definition = useMemo(() => {
    return (
      (version?.definition as {
        nodes?: RawDefinitionNode[];
        edges?: Array<{ id: string; source: string; target: string; targetHandle?: string | null }>;
      }) || { nodes: [], edges: [] }
    );
  }, [version]);

  const rawNodes = useMemo(() => definition.nodes || [], [definition]);
  const rawEdges = useMemo(() => definition.edges || [], [definition]);

  const { data: catalog = [] } = useNodeTypes();
  const eventTriggerNode = rawNodes.find((n) =>
    triggerService.webhookHint(catalog.find((t) => t.key === n.data?.key)?.configSchema),
  );
  const hasScheduleTrigger = rawNodes.some((n) => n.data?.key === 'trigger.schedule');

  const initialNodes = useMemo(() => {
    return rawNodes.map((n, idx) => mapDefinitionNodeToRunner(n, idx, rawEdges));
  }, [rawNodes, rawEdges]);

  const initialEdges = useMemo(() => {
    return rawEdges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      ...(e.targetHandle === 'left' || e.targetHandle === 'right' ? { targetHandle: e.targetHandle } : {}),
      animated: false,
      style: { stroke: '#94a3b8', strokeWidth: 2 },
    }));
  }, [rawEdges]);

  useEffect(() => {
    setNodes(initialNodes);
    setEdges(initialEdges);
  }, [initialNodes, initialEdges, setNodes, setEdges]);

  const canvasExecution = isPending ? undefined : executionResult;
  const canvasNodes = useMemo(() => {
    const states = mapExecutionNodeStates(
      nodes.map((node) => node.id),
      canvasExecution?.nodeLogs ?? [],
    );
    return nodes.map((node) => ({
      ...node,
      data: { ...node.data, ...states.get(node.id) },
    }));
  }, [nodes, canvasExecution]);

  const executionStatus = canvasExecution?.status;
  const canvasEdges = useMemo(() => {
    const stroke = executionStatus === 'SUCCESS'
      ? '#10b981'
      : executionStatus === 'FAILED' ? '#f43f5e' : '#94a3b8';
    const animated = executionStatus === 'QUEUED' || executionStatus === 'RUNNING';
    return edges.map((edge) => ({
      ...edge,
      animated,
      style: { stroke, strokeWidth: 2 },
    }));
  }, [edges, executionStatus]);

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <VersionHeader
        workflowId={workflowId}
        versionNumber={version?.versionNumber}
      />

      <main className="flex-1 container mx-auto max-w-7xl px-4 sm:px-6 py-8 space-y-8">
        {isLoading && (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="size-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            <p className="mt-3 text-sm text-muted-foreground">Đang tải chi tiết phiên bản…</p>
          </div>
        )}

        {isError && (
          <Card className="border-destructive/30 bg-destructive/5 mb-8">
            <CardHeader>
              <CardTitle className="text-destructive text-base">Không tìm thấy phiên bản</CardTitle>
              <CardDescription>
                Phiên bản có thể đã bị xóa hoặc đường dẫn không hợp lệ.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" size="sm" onClick={() => refetch()}>
                Thử lại
              </Button>
            </CardContent>
          </Card>
        )}

        {!isLoading && !isError && version && (
          <div className="space-y-8">
            <ExecutionControlBar
              workflowId={workflowId}
              versionId={versionId}
              versionNumber={version.versionNumber}
              publishedAt={version.publishedAt}
              streamState={streamState}
              hasSelectedExecution={Boolean(selectedExecutionId)}
              isPending={isPending}
              onRun={handleRun}
              eventTriggerNode={eventTriggerNode}
              hasScheduleTrigger={hasScheduleTrigger}
            />

            {startExecutionError && (
              <Alert variant="destructive" role="alert">
                <AlertCircle className="size-4" />
                <AlertTitle>Không bắt đầu được lượt chạy</AlertTitle>
                <AlertDescription>{startExecutionError}</AlertDescription>
              </Alert>
            )}

            {executionError && selectedExecutionId && (
              <Alert variant="destructive" role="alert">
                <AlertCircle className="size-4" />
                <AlertTitle>Không tải được lượt chạy</AlertTitle>
                <AlertDescription>
                  Tải lại lượt chạy đã chọn hoặc chọn một lượt khác trong lịch sử.
                </AlertDescription>
              </Alert>
            )}

            <ExecutionHistoryFilterBar onApply={setHistoryFilters} />
            {executionHistoryError && (
              <Alert variant="destructive" role="alert">
                <AlertCircle className="size-4" />
                <AlertTitle>Không tải được lịch sử lượt chạy.</AlertTitle>
                <AlertDescription>
                  <Button variant="outline" size="sm" onClick={retryExecutionHistory}>Tải lại lịch sử</Button>
                </AlertDescription>
              </Alert>
            )}
            {executionHistory && (
              <ExecutionHistoryList
                executions={executionHistory}
                selectedId={selectedExecutionId}
                onSelect={selectExecution}
              />
            )}

            {executionResult && (
              <ExecutionResultStats key={executionResult.id} executionResult={executionResult} />
            )}

            <VersionCanvas
              workflowId={workflowId}
              versionNumber={version.versionNumber}
              nodes={canvasNodes}
              edges={canvasEdges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
            />

            {executionResult && (
              <ExecutionNodeLogTable nodeLogs={executionResult.nodeLogs} />
            )}

            <VersionStructureCard
              nodes={rawNodes}
              edgesCount={rawEdges.length}
            />
          </div>
        )}
      </main>
    </div>
  );
};
