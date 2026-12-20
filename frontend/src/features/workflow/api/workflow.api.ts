import { apiClient } from '../../../shared/api/http-client';
import type { WorkflowDraft } from '../hooks/useWorkflowDraft';
import type { NodeTypeDefinition } from '../models/workflow.model';
import type { PublishResult, WorkflowSummary } from '../types/workflow.types';

export const workflowApi = {
  createWorkflow: async (name = 'Quy trình mới'): Promise<{ id: string }> => {
    const res = await apiClient.post<{ data: { id: string } }>(
      '/api/workflows',
      { name },
    );
    return res.data.data;
  },

  getWorkflows: async (): Promise<WorkflowSummary[]> => {
    const res = await apiClient.get<{ data: WorkflowSummary[] }>(
      '/api/workflows',
    );
    return res.data.data;
  },

  renameWorkflow: async (id: string, name: string): Promise<void> => {
    await apiClient.patch(`/api/workflows/${id}`, { name });
  },

  deleteWorkflow: async (id: string): Promise<void> => {
    await apiClient.delete(`/api/workflows/${id}`);
  },

  getDraft: async (id: string): Promise<WorkflowDraft> => {
    const res = await apiClient.get<{ data: WorkflowDraft }>(
      `/api/workflows/${id}/draft`,
    );
    return res.data.data;
  },

  saveDraft: async (id: string, definition: unknown): Promise<void> => {
    await apiClient.put(`/api/workflows/${id}/draft`, { definition });
  },

  publishWorkflow: async (id: string): Promise<PublishResult> => {
    const res = await apiClient.post<{ data: PublishResult }>(`/api/workflows/${id}/versions`);
    return res.data.data;
  },

  getNodeMetadata: async (keys: string[], signal?: AbortSignal): Promise<NodeTypeDefinition[]> => {
    const res = await apiClient.get<{ data: NodeTypeDefinition[] }>('/api/node-types/metadata', { params: { keys: keys.join(',') }, signal });
    return res.data.data;
  },

  getNodeTypes: async (): Promise<NodeTypeDefinition[]> => {
    const res = await apiClient.get<{ data: NodeTypeDefinition[] }>(
      '/api/node-types',
    );
    return res.data.data;
  },
};
