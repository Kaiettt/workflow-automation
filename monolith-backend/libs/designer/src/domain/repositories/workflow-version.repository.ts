import { WorkflowVersion } from '../entities/workflow-version.entity';

export interface RestoreWorkflowVersionInput {
  workflowId: string;
  workflowName: string;
  ownerId: string;
  targetVersion: WorkflowVersion;
  currentDefinition: Record<string, unknown> | null;
  userId: string;
  publishCurrentDraft: boolean;
  createBackup: boolean;
  backupWorkflowName?: string;
}

export interface RestoreWorkflowVersionResult {
  newPublishedVersionNumber?: number;
  newPublishedVersionId?: string;
  backupWorkflowId?: string;
  draftUpdatedAt: Date;
}

export abstract class WorkflowVersionRepository {
  abstract findById(id: string): Promise<WorkflowVersion | null>;
  abstract findByWorkflowId(workflowId: string): Promise<WorkflowVersion[]>;
  abstract findLatestByWorkflowId(
    workflowId: string,
  ): Promise<WorkflowVersion | null>;
  abstract saveAsCurrent(version: WorkflowVersion): Promise<void>;
  abstract restoreVersion(
    input: RestoreWorkflowVersionInput,
  ): Promise<RestoreWorkflowVersionResult>;
}
