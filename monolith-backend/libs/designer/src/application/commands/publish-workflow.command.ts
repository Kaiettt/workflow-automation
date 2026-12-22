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
  ) {}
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
  ) {}

  async execute(command: PublishWorkflowCommand): Promise<{
    versionId: string;
    versionNumber: number;
    // Set when the workflow is active: the version that listens now, and the
    // reason when the new version could not listen (see SwitchActiveVersionResult).
    activation?: NonNullable<SwitchActiveVersionResult>;
  }> {
    const { workflowId, publishedById } = command;

    const existingWorkflow = await this.workflowRepo.findById(workflowId);
    if (!existingWorkflow) {
      throw new NotFoundException(`Workflow with ID ${workflowId} not found.`);
    }

    const draft = await this.workflowDraftRepo.findById(workflowId);
    if (!draft || !draft.definition) {
      throw new BadRequestException('Workflow draft is empty or not found.');
    }

    const nodeKeys = extractNodeCatalogKeys(draft.definition.nodes || []);
    const nodeTypes = await this.queryBus.execute<
      GetNodeConfigSchemasQuery,
      NodeCatalogTypeInfo[]
    >(new GetNodeConfigSchemasQuery(nodeKeys));

    const nodeTypesByKey = new Map(
      nodeTypes.map((nodeType) => [nodeType.key, nodeType]),
    );

    const validationReport = validateWorkflowDraft(
      draft.definition,
      nodeTypesByKey,
    );
    const triggerIssues = await this.checkTriggers(
      new CheckPublishTriggersQuery(
        workflowId,
        existingWorkflow.ownerId,
        draft.definition,
      ),
    );
    const issues = [...validationReport.issues, ...triggerIssues];

    for (const node of (draft.definition.nodes ?? []) as Array<{
      id: string;
      data?: { key?: string; config?: Record<string, unknown> };
    }>) {
      const config = node.data?.config;
      if (
        node.data?.key !== 'integration.google_sheet.readRows' ||
        !config ||
        (config.operation !== 'append' && config.operation !== 'update')
      )
        continue;
      if (
        typeof config.credential_id === 'string' &&
        config.credential_id &&
        !(await this.queryBus.execute<CheckSheetsWriteQuery, boolean>(
          new CheckSheetsWriteQuery(
            config.credential_id,
            existingWorkflow.ownerId,
          ),
        ))
      ) {
        issues.push({
          code: 'SHEETS_WRITE_ACCESS_REQUIRED',
          severity: 'error',
          nodeId: node.id,
          field: 'credential_id',
          message: 'Hãy kết nối Google có quyền ghi bảng tính.',
        });
      }
    }
    if (issues.length > 0) {
      await this.saveValidationErrors(draft, issues);
      throw new BadRequestException({
        message: 'Workflow validation failed.',
        issues,
      });
    }

    // Success - clear validation errors
    if (draft.validationErrors) {
      draft.validationErrors = null;
      await this.workflowDraftRepo.upsert(draft);
    }

    // Create version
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

    this.eventBus.publish(
      new WorkflowPublishedEvent(workflowId, newVersion.id, draft.definition),
    );

    const activation = await switchActiveVersion(this.commandBus, workflowId);

    return {
      versionId: newVersion.id,
      versionNumber: newVersion.versionNumber,
      ...(activation ? { activation } : {}),
    };
  }

  // Answered by the triggers module (credentials and channels of trigger
  // nodes). A missing handler is a wiring bug and fails the publish.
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
  ) {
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
