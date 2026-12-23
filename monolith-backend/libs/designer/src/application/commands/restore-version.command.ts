import {
  CommandBus,
  CommandHandler,
  EventBus,
  ICommandHandler,
} from '@nestjs/cqrs';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { WorkflowRepository } from '../../domain/repositories/workflow.repository';
import { WorkflowDraftRepository } from '../../domain/repositories/workflow-draft.repository';
import { WorkflowVersionRepository } from '../../domain/repositories/workflow-version.repository';
import { RestoreStrategy } from '../../presentation/http/dtos/restore-version.dto';
import { WorkflowPublishedEvent } from '../events/workflow-published.event';
import { switchActiveVersion } from './publish-workflow.command';
import { Workflow } from '../../domain/entities/workflow.entity';
import { WorkflowDraft } from '../../domain/entities/workflow-draft.entity';
import { WorkflowVersion } from '../../domain/entities/workflow-version.entity';

export class RestoreVersionCommand {
  constructor(
    public readonly workflowId: string,
    public readonly versionId: string,
    public readonly userId: string,
    public readonly strategy: RestoreStrategy,
    public readonly backupWorkflowName?: string,
    public readonly publishComment?: string,
  ) {}
}

export interface RestoreVersionResult {
  workflowId: string;
  restoredFromVersionId: string;
  restoredVersionNumber: number;
  strategyUsed: RestoreStrategy;
  newPublishedVersionNumber?: number;
  backupWorkflowId?: string;
  draftUpdatedAt: string;
  definition: any;
}

@CommandHandler(RestoreVersionCommand)
export class RestoreVersionHandler implements ICommandHandler<RestoreVersionCommand> {
  constructor(
    private readonly workflowRepo: WorkflowRepository,
    private readonly workflowDraftRepo: WorkflowDraftRepository,
    private readonly workflowVersionRepo: WorkflowVersionRepository,
    private readonly eventBus: EventBus,
    private readonly commandBus: CommandBus,
  ) {}

  async execute(command: RestoreVersionCommand): Promise<RestoreVersionResult> {
    const workflow = await this.findWorkflow(command.workflowId);
    const targetVersion = await this.findTargetVersion(
      command.workflowId,
      command.versionId,
    );
    const currentDraft = await this.workflowDraftRepo.findById(
      command.workflowId,
    );

    const outcome = await this.workflowVersionRepo.restoreVersion({
      workflowId: workflow.id,
      workflowName: workflow.name,
      ownerId: workflow.ownerId,
      targetVersion,
      currentDefinition: currentDraft?.definition ?? null,
      userId: command.userId,
      publishCurrentDraft:
        command.strategy === RestoreStrategy.PUBLISH_THEN_RESTORE,
      createBackup: command.strategy === RestoreStrategy.BACKUP_THEN_RESTORE,
      backupWorkflowName: command.backupWorkflowName,
    });

    await this.publishRestoredSnapshot(
      workflow,
      currentDraft,
      outcome.newPublishedVersionId,
    );

    return {
      workflowId: workflow.id,
      restoredFromVersionId: targetVersion.id,
      restoredVersionNumber: targetVersion.versionNumber,
      strategyUsed: command.strategy,
      newPublishedVersionNumber: outcome.newPublishedVersionNumber,
      backupWorkflowId: outcome.backupWorkflowId,
      draftUpdatedAt: outcome.draftUpdatedAt.toISOString(),
      definition: targetVersion.definition,
    };
  }

  private async findWorkflow(workflowId: string): Promise<Workflow> {
    const workflow = await this.workflowRepo.findById(workflowId);
    if (!workflow) {
      throw new NotFoundException(`Workflow with ID ${workflowId} not found.`);
    }
    return workflow;
  }

  private async findTargetVersion(
    workflowId: string,
    versionId: string,
  ): Promise<WorkflowVersion> {
    const targetVersion = await this.workflowVersionRepo.findById(versionId);
    if (!targetVersion) {
      throw new NotFoundException(
        `Workflow version with ID ${versionId} not found.`,
      );
    }
    if (targetVersion.workflowId !== workflowId) {
      throw new BadRequestException(
        'Target version does not belong to this workflow.',
      );
    }
    return targetVersion;
  }

  private async publishRestoredSnapshot(
    workflow: Workflow,
    currentDraft: WorkflowDraft | null,
    publishedVersionId?: string,
  ): Promise<void> {
    if (!publishedVersionId || !currentDraft) return;

    this.eventBus.publish(
      new WorkflowPublishedEvent(
        workflow.id,
        publishedVersionId,
        currentDraft.definition,
      ),
    );
    await switchActiveVersion(this.commandBus, workflow.id);
  }
}
