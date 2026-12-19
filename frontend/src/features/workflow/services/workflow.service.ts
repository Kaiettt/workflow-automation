import { AxiosError } from 'axios';
import { workflowApi } from '../api/workflow.api';
import type { WorkflowDraft } from '../hooks/useWorkflowDraft';
import type { NodeTypeDefinition } from '../models/workflow.model';
import type { PublishResult, WorkflowSummary } from '../types/workflow.types';
import {
  WorkflowPublishValidationError,
  type WorkflowValidationIssue,
} from '../models/workflow-validation.model';

function isValidationIssue(value: unknown): value is WorkflowValidationIssue {
  if (typeof value !== 'object' || value === null) return false;
  const issue = value as Record<string, unknown>;
  return (
    typeof issue.code === 'string' &&
    typeof issue.message === 'string' &&
    (issue.nodeId === undefined || typeof issue.nodeId === 'string') &&
    (issue.field === undefined || typeof issue.field === 'string')
  );
}

export const workflowService = {
  async createWorkflow(name?: string): Promise<string> {
    const data = await workflowApi.createWorkflow(name);
    return data.id;
  },

  getWorkflows: (): Promise<WorkflowSummary[]> => workflowApi.getWorkflows(),

  renameWorkflow: (id: string, name: string): Promise<void> =>
    workflowApi.renameWorkflow(id, name),

  deleteWorkflow: (id: string): Promise<void> => workflowApi.deleteWorkflow(id),

  async getDraft(id: string): Promise<WorkflowDraft> {
    try {
      return await workflowApi.getDraft(id);
    } catch (error: unknown) {
      if (error instanceof AxiosError && error.response?.status === 404) {
        return {
          definition: {
            nodes: [],
            edges: [],
            viewport: { x: 0, y: 0, zoom: 1 },
          },
        };
      }
      throw error;
    }
  },

  saveDraft: (id: string, definition: unknown): Promise<void> =>
    workflowApi.saveDraft(id, definition),

  async publishWorkflow(id: string): Promise<PublishResult> {
    try {
      return await workflowApi.publishWorkflow(id);
    } catch (error: unknown) {
      if (
        error instanceof AxiosError &&
        error.response?.data &&
        typeof error.response.data === 'object' &&
        'message' in error.response.data
      ) {
        const response = error.response.data as Record<string, unknown>;
        const issues = Array.isArray(response.issues)
          ? response.issues.filter(isValidationIssue)
          : [];
        if (issues.length > 0) {
          throw new WorkflowPublishValidationError(
            String(response.message),
            issues,
            { cause: error },
          );
        }
        throw new Error(String(response.message), { cause: error });
      }
      throw new Error('Không phát hành được quy trình', { cause: error });
    }
  },

  getNodeTypes: (): Promise<NodeTypeDefinition[]> => workflowApi.getNodeTypes(),
};
