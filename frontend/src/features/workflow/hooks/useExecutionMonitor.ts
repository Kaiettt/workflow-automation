import { useState, useCallback, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useExecution } from './useExecution';
import { useExecutionHistory } from './useExecutionHistory';
import { useExecutionStream } from './useExecutionStream';
import { useStartExecution } from './useStartExecution';
import {
  applyExecutionStreamEvent,
  executionDetailQueryKey,
  executionHistoryQueryKey,
  updateExecutionHistoryStatus,
} from '../utils/execution-cache.util';
import { isTerminalExecutionState } from '../utils/execution-status.util';
import type {
  ExecutionHistoryItem,
  ExecutionHistoryFilters,
  ExecutionHistoryPage,
  ExecutionResult,
} from '../types/execution.types';

export interface UseExecutionMonitorOptions {
  workflowId: string;
  versionId: string;
  onBeforeRun?: () => void;
  historyFilters?: ExecutionHistoryFilters;
}

export interface UseExecutionMonitorReturn {
  selectedExecutionId: string | null;
  selectExecution: (executionId: string) => void;
  executionResult: ExecutionResult | undefined;
  executionError: boolean;
  executionHistory: ExecutionHistoryItem[] | undefined;
  executionHistoryError: boolean;
  retryExecutionHistory: () => void;
  streamState: 'connected' | 'reconnecting' | 'disconnected';
  isPending: boolean;
  startExecutionError: string | null;
  handleRun: () => void;
}

export function useExecutionMonitor({
  workflowId,
  versionId,
  onBeforeRun,
  historyFilters,
}: UseExecutionMonitorOptions): UseExecutionMonitorReturn {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedExecutionId = searchParams.get('execution');
  const queryClient = useQueryClient();
  const [stream, setStream] = useState<{
    executionId: string | null;
    state: UseExecutionMonitorReturn['streamState'];
  }>();
  const [startExecutionError, setStartExecutionError] = useState<string | null>(null);
  const streamState = stream?.executionId === selectedExecutionId
    ? stream.state
    : 'disconnected';

  const { data: snapshot, isError: executionError } = useExecution(
    selectedExecutionId,
    1000,
    streamState !== 'connected',
  );
  const executionResult = snapshot?.id === selectedExecutionId ? snapshot : undefined;

  useExecutionStream(
    selectedExecutionId,
    (event) => {
      if (!selectedExecutionId || event.executionId !== selectedExecutionId) return;

      queryClient.setQueryData<ExecutionResult>(
        executionDetailQueryKey(selectedExecutionId),
        (current) => applyExecutionStreamEvent(current, event),
      );
    },
    (state) => setStream({ executionId: selectedExecutionId, state }),
  );

  const { data: historyPage, isError: executionHistoryError, refetch: refetchHistory } = useExecutionHistory(workflowId, versionId, historyFilters);
  const displayedHistory = historyPage && executionResult
    ? updateExecutionHistoryStatus(historyPage, executionResult)
    : historyPage;
  const shouldUpdateHistory = displayedHistory !== historyPage &&
    isTerminalExecutionState('', executionResult?.status);

  useEffect(() => {
    if (!shouldUpdateHistory || !executionResult) return;
    const key = executionHistoryQueryKey(workflowId, versionId, historyFilters);
    const cachedPage = queryClient.getQueryData<ExecutionHistoryPage>(key);
    if (!cachedPage) return;

    const updatedPage = updateExecutionHistoryStatus(cachedPage, executionResult);
    if (updatedPage !== cachedPage) queryClient.setQueryData(key, updatedPage);
  }, [executionResult, historyFilters, queryClient, shouldUpdateHistory, versionId, workflowId]);

  const selectExecution = useCallback(
    (executionId: string) => {
      setSearchParams(
        (current) => {
          current.set('execution', executionId);
          return current;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const startExecutionMutation = useStartExecution({
    workflowId,
    workflowVersionId: versionId,
    onSuccess: (data) => {
      setStartExecutionError(null);
      selectExecution(data.id);
    },
    onError: (err: unknown) => {
      console.error('Run execution error:', err);
      const message =
        err instanceof Error
          ? err.message
          : 'Có lỗi khi chạy quy trình.';
      setStartExecutionError(message);
    },
  });

  const handleRun = useCallback(() => {
    if (!versionId || startExecutionMutation.isPending) return;
    setStartExecutionError(null);
    onBeforeRun?.();
    startExecutionMutation.mutate({
      workflow_version_id: versionId,
      idempotency_key: crypto.randomUUID(),
    });
  }, [versionId, startExecutionMutation, onBeforeRun]);

  return {
    selectedExecutionId,
    selectExecution,
    executionResult,
    executionError,
    executionHistory: displayedHistory?.items.filter((item) => !historyFilters?.status || item.status === historyFilters.status),
    executionHistoryError,
    retryExecutionHistory: () => { void refetchHistory(); },
    streamState,
    isPending: startExecutionMutation.isPending,
    startExecutionError,
    handleRun,
  };
}

