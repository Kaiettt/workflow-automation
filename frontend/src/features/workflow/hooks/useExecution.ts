import { isAxiosError } from 'axios';
import { useQuery } from '@tanstack/react-query';
import { executionService } from '../services/execution.service';
import type { ExecutionResult } from '../types/execution.types';
import {
  executionDetailQueryKey,
  mergeExecutionSnapshot,
} from '../utils/execution-cache.util';
import { isTerminalExecutionState } from '../utils/execution-status.util';

export function useExecution(
  executionId: string | null,
  pollIntervalMs = 1000,
  pollingEnabled = true,
) {
  return useQuery<ExecutionResult>({
    queryKey: executionDetailQueryKey(executionId),
    queryFn: async ({ client }) => {
      if (!executionId) throw new Error('Execution ID is required');
      const snapshot = await executionService.getExecution(executionId);
      return mergeExecutionSnapshot(
        client.getQueryData<ExecutionResult>(executionDetailQueryKey(executionId)),
        snapshot,
      );
    },
    enabled: Boolean(executionId),
    refetchInterval: (query) => {
      if (query.state.data?.status === 'WAITING') {
        const due = Date.parse(query.state.data.wakeAt ?? '');
        return Number.isFinite(due) ? Math.max(2000, Math.min(30000, due - Date.now())) : 15000;
      }
      if (!pollingEnabled) return false;

      if (
        isAxiosError(query.state.error) &&
        (query.state.error.response?.status === 403 ||
          query.state.error.response?.status === 404)
      ) {
        return false;
      }

      return query.state.data &&
        isTerminalExecutionState('', query.state.data.status)
        ? false
        : pollIntervalMs;
    },
  });
}