/* eslint-disable @typescript-eslint/no-unsafe-argument */
import {
  CommandBus,
  CommandHandler,
  EventBus,
  ICommandHandler,
  QueryBus,
} from '@nestjs/cqrs';
import { CheckSheetsWriteQuery } from '@app/integrations/application/queries/check-sheets-write.query';
import {
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { WorkflowDraftRepository } from '../../domain/repositories/workflow-draft.repository';
import { WorkflowRepository } from '../../domain/repositories/workflow.repository';
import { WorkflowVersionRepository } from '../../domain/repositories/workflow-version.repository';
import { WorkflowVersionConflictError } from '../../domain/repositories/workflow-version-conflict.error';
import { WorkflowVersion } from '../../domain/entities/workflow-version.entity';
import { WorkflowDraft } from '../../domain/entities/workflow-draft.entity';
import { GetNodeConfigSchemasQuery } from '@app/node-library/application/queries/get-node-config-schemas.query';
import { WorkflowPublishedEvent } from '../events/workflow-published.event';
import { CheckPublishTriggersQuery } from '../queries/check-publish-triggers.query';
import {
  SwitchActiveVersionCommand,
  SwitchActiveVersionResult,
} from './switch-active-version.command';
import {
  extractNodeCatalogKeys,
  validateWorkflowDraft,
  NodeCatalogTypeInfo,
  PublishValidationIssue,
} from '../utils';

export class PublishWorkflowCommand {
  constructor(
    public readonly workflowId: string,
    public readonly publishedById: string,
  ) { }
}

@CommandHandler(PublishWorkflowCommand)
export class PublishWorkflowHandler implements ICommandHandler<PublishWorkflowCommand> {
  constructor(
    private readonly workflowRepo: WorkflowRepository,
    private readonly workflowDraftRepo: WorkflowDraftRepository,
    private readonly workflowVersionRepo: WorkflowVersionRepository,
    private readonly queryBus: QueryBus,
    private readonly eventBus: EventBus,
    private readonly commandBus: CommandBus,
  ) { }

  async execute(command: PublishWorkflowCommand): Promise<{
    versionId: string;
    versionNumber: number;
    // Set when the workflow is active: the version that listens now, and the
    // reason when the new version could not listen (see SwitchActiveVersionResult).
    activation?: NonNullable<SwitchActiveVersionResult>;
  }> {
    const workflow = await this.findWorkflow(command.workflowId);
    const draft = await this.findDraft(command.workflowId);

    const issues = await this.collectPublishIssues(
      command.workflowId,
      workflow.ownerId,
      draft,
    );
    if (issues.length > 0) {
      await this.saveValidationErrors(draft, issues);
      throw new BadRequestException({
        message: 'Workflow validation failed.',
        issues,
      });
    }

    await this.clearValidationErrors(draft);

    const newVersion = await this.createPublishedVersion(
      command.workflowId,
      command.publishedById,
      draft,
    );

    this.publishPublishedEvent(command.workflowId, newVersion, draft);

    const activation = await switchActiveVersion(
      this.commandBus,
      command.workflowId,
    );

    return {
      versionId: newVersion.id,
      versionNumber: newVersion.versionNumber,
      ...(activation ? { activation } : {}),
    };
  }

  private async findWorkflow(workflowId: string) {
    const workflow = await this.workflowRepo.findById(workflowId);
    if (!workflow) {
      throw new NotFoundException(`Workflow with ID ${workflowId} not found.`);
    }
    return workflow;
  }

  private async findDraft(workflowId: string): Promise<WorkflowDraft> {
    const draft = await this.workflowDraftRepo.findById(workflowId);
    if (!draft || !draft.definition) {
      throw new BadRequestException('Workflow draft is empty or not found.');
    }
    return draft;
  }

  private async collectPublishIssues(
    workflowId: string,
    ownerId: string,
    draft: WorkflowDraft,
  ): Promise<PublishValidationIssue[]> {
    const nodeTypes = await this.loadNodeCatalog(draft);
    const nodeTypesByKey = new Map(
      nodeTypes.map((nodeType) => [nodeType.key, nodeType]),
    );

    const validationReport = validateWorkflowDraft(
      draft.definition,
      nodeTypesByKey,
    );
    const triggerIssues = await this.checkTriggers(
      new CheckPublishTriggersQuery(workflowId, ownerId, draft.definition),
    );
    const sheetsIssues = await this.checkSheetsWriteAccess(ownerId, draft);

    return [...validationReport.issues, ...triggerIssues, ...sheetsIssues];
  }

  private async loadNodeCatalog(
    draft: WorkflowDraft,
  ): Promise<NodeCatalogTypeInfo[]> {
    const nodeKeys = extractNodeCatalogKeys(draft.definition.nodes ?? []);
    return this.queryBus.execute<
      GetNodeConfigSchemasQuery,
      NodeCatalogTypeInfo[]
    >(new GetNodeConfigSchemasQuery(nodeKeys));
  }

  private async checkSheetsWriteAccess(
    ownerId: string,
    draft: WorkflowDraft,
  ): Promise<PublishValidationIssue[]> {
    const issues: PublishValidationIssue[] = [];

    for (const node of (draft.definition.nodes ?? []) as Array<{
      id: string;
      data?: { key?: string; config?: Record<string, unknown> };
    }>) {
      if (!this.needsSheetsWriteCheck(node)) continue;

      const credentialId = node.data?.config?.credential_id;
      if (
        typeof credentialId === 'string' &&
        credentialId &&
        !(await this.queryBus.execute<CheckSheetsWriteQuery, boolean>(
          new CheckSheetsWriteQuery(credentialId, ownerId),
        ))
      ) {
        issues.push(this.createSheetsWriteIssue(node.id));
      }
    }

    return issues;
  }

  private needsSheetsWriteCheck(node: {
    data?: { key?: string; config?: Record<string, unknown> };
  }): boolean {
    const config = node.data?.config;
    return (
      node.data?.key === 'integration.google_sheet.readRows' &&
      !!config &&
      (config.operation === 'append' || config.operation === 'update')
    );
  }

  private createSheetsWriteIssue(nodeId: string): PublishValidationIssue {
    return {
      code: 'SHEETS_WRITE_ACCESS_REQUIRED',
      severity: 'error',
      nodeId,
      field: 'credential_id',
      message: 'Hãy kết nối Google có quyền ghi bảng tính.',
    };
  }

  private async clearValidationErrors(draft: WorkflowDraft): Promise<void> {
    if (!draft.validationErrors) return;

    draft.validationErrors = null;
    await this.workflowDraftRepo.upsert(draft);
  }

  private async createPublishedVersion(
    workflowId: string,
    publishedById: string,
    draft: WorkflowDraft,
  ): Promise<WorkflowVersion> {
    const latestVersion =
      await this.workflowVersionRepo.findLatestByWorkflowId(workflowId);
    const newVersionNumber = latestVersion
      ? latestVersion.versionNumber + 1
      : 1;
    const newVersion = WorkflowVersion.create({
      workflowId,
      versionNumber: newVersionNumber,
      definition: draft.definition,
      publishedById,
    });

    await this.savePublishedVersion(newVersion);
    return newVersion;
  }

  private async savePublishedVersion(
    newVersion: WorkflowVersion,
  ): Promise<void> {
    try {
      await this.workflowVersionRepo.saveAsCurrent(newVersion);
    } catch (error) {
      if (error instanceof WorkflowVersionConflictError) {
        throw new ConflictException(
          'Quy trình vừa được phát hành trong yêu cầu khác. Vui lòng thử lại.',
        );
      }
      throw error;
    }
  }

  private publishPublishedEvent(
    workflowId: string,
    version: WorkflowVersion,
    draft: WorkflowDraft,
  ): void {
    this.eventBus.publish(
      new WorkflowPublishedEvent(workflowId, version.id, draft.definition),
    );
  }

  private async checkTriggers(
    query: CheckPublishTriggersQuery,
  ): Promise<PublishValidationIssue[]> {
    const issues = await this.queryBus.execute<
      CheckPublishTriggersQuery,
      PublishValidationIssue[] | undefined
    >(query);
    return Array.isArray(issues) ? issues : [];
  }

  private async saveValidationErrors(
    draft: WorkflowDraft,
    issues: PublishValidationIssue[],
  ): Promise<void> {
    draft.validationErrors = { issues };
    await this.workflowDraftRepo.upsert(draft);
  }
}

// Handled by the triggers module. A missing handler is a wiring bug: it
// throws instead of silently leaving an active workflow on the old version.
export function switchActiveVersion(
  commandBus: CommandBus,
  workflowId: string,
): Promise<SwitchActiveVersionResult> {
  return commandBus.execute<
    SwitchActiveVersionCommand,
    SwitchActiveVersionResult
  >(new SwitchActiveVersionCommand(workflowId));
}
