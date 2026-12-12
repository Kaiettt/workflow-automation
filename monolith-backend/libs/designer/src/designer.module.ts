import { Module } from '@nestjs/common';
import { WorkflowOwnershipGuard } from './infrastructure/workflow-ownership.guard';
import { CqrsModule } from '@nestjs/cqrs';
import { AuthModule } from '@app/auth';
import { WorkflowDraftsController } from './presentation/http/workflow-drafts.controller';
import { WorkflowsController } from './presentation/http/workflows.controller';
import { SaveDraftHandler } from './application/commands/save-draft.command';
import { CreateWorkflowHandler } from './application/commands/create-workflow.command';
import { RenameWorkflowHandler } from './application/commands/rename-workflow.command';
import { DeleteWorkflowHandler } from './application/commands/delete-workflow.command';
import { GetWorkflowDraftHandler } from './application/queries/get-workflow-draft.query';
import { PrismaWorkflowRepository } from './infrastructure/persistence/prisma-workflow.repository';
import { PrismaWorkflowDraftRepository } from './infrastructure/persistence/prisma-workflow-draft.repository';
import { WorkflowRepository } from './domain/repositories/workflow.repository';
import { WorkflowDraftRepository } from './domain/repositories/workflow-draft.repository';

import { PublishWorkflowHandler } from './application/commands/publish-workflow.command';
import { RestoreVersionHandler } from './application/commands/restore-version.command';
import { GetDraftStatusHandler } from './application/queries/get-draft-status.query';
import { GetWorkflowsHandler } from './application/queries/get-workflows.query';
import { GetWorkflowVersionsHandler } from './application/queries/get-workflow-versions.query';
import { GetWorkflowVersionHandler } from './application/queries/get-workflow-version.query';
import { WorkflowVersionRepository } from './domain/repositories/workflow-version.repository';
import { PrismaWorkflowVersionRepository } from './infrastructure/persistence/prisma-workflow-version.repository';
import { NodeLibraryModule } from '@app/node-library';
import { ExecutionModule } from '@app/execution';

const CommandHandlers = [
  SaveDraftHandler,
  CreateWorkflowHandler,
  RenameWorkflowHandler,
  DeleteWorkflowHandler,
  PublishWorkflowHandler,
  RestoreVersionHandler,
];
const QueryHandlers = [
  GetWorkflowDraftHandler,
  GetDraftStatusHandler,
  GetWorkflowsHandler,
  GetWorkflowVersionsHandler,
  GetWorkflowVersionHandler,
];
const Repositories = [
  {
    provide: WorkflowRepository,
    useClass: PrismaWorkflowRepository,
  },
  {
    provide: WorkflowDraftRepository,
    useClass: PrismaWorkflowDraftRepository,
  },
  {
    provide: WorkflowVersionRepository,
    useClass: PrismaWorkflowVersionRepository,
  },
];

@Module({
  imports: [CqrsModule, AuthModule, NodeLibraryModule, ExecutionModule],
  controllers: [WorkflowDraftsController, WorkflowsController],
  providers: [
    WorkflowOwnershipGuard,
    ...CommandHandlers,
    ...QueryHandlers,
    ...Repositories,
  ],
})
export class DesignerModule {}
