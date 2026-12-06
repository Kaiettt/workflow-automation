import { useQuery } from '@tanstack/react-query';
import { executionService } from '../services/execution.service';
import type { ExecutionHistoryPage, ExecutionResult } from '../types/execution.types';
import { executionHistoryQueryKey } from '../utils/execution-cache.util';
import { isTerminalExecutionState } from '../utils/execution-status.util';

export function useExecutionHistory(
  workflowId: string,
  workflowVersionId?: string,
) {
  return useQuery({
    queryKey: executionHistoryQueryKey(workflowId, workflowVersionId),
    queryFn: async ({ client, queryKey }) => {
      const page = await executionService.listExecutions({ workflowId, workflowVersionId });
      const cachedPage = client.getQueryData<ExecutionHistoryPage>(queryKey);
      const cachedStatuses = new Map(cachedPage?.items.map(({ id, status }) => [id, status]));

      return {
        ...page,
        items: page.items.map((item) => {
          if (isTerminalExecutionState('', item.status)) return item;

          const cachedStatus = cachedStatuses.get(item.id);
          const knownStatus = isTerminalExecutionState('', cachedStatus)
            ? cachedStatus
            : client.getQueryData<ExecutionResult>(['execution', item.id])?.status;

          return knownStatus && isTerminalExecutionState('', knownStatus)
            ? { ...item, status: knownStatus }
            : item;
        }),
      };
    },
    enabled: Boolean(workflowId),
  });
}
