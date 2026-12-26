import { Module } from '@nestjs/common';
import { NodeLibraryModule } from '@app/node-library';
import { CqrsModule } from '@nestjs/cqrs';
import { AuthModule } from '@app/auth';
import { PrismaModule } from '@app/database';
import { ConnectorModule } from '@app/connector';
import { AdminReadPort } from '@app/admin/application/ports/admin-read.port';
import { AdminReadHandler } from '@app/admin/application/queries/admin-read.query';
import { PrismaAdminRead } from '@app/admin/infrastructure/persistence/prisma-admin-read';
import { AdminMutationFieldsGuard } from '@app/admin/presentation/http/guards/admin-mutation-fields.guard';
import {
  UpdateSubscriptionPlanHandler,
  SubscriptionPlanAdminPort,
} from '@app/admin/application/commands/update-subscription-plan.command';
import { PrismaSubscriptionPlanAdminRepository } from '@app/admin/infrastructure/persistence/prisma-subscription-plan-admin.repository';
import { AdminAuditController } from '@app/admin/presentation/http/controllers/admin-audit.controller';
import { AdminExecutionsController } from '@app/admin/presentation/http/controllers/admin-executions.controller';
import { AdminNodeTypesController } from '@app/admin/presentation/http/controllers/admin-node-types.controller';
import { AdminUsersController } from '@app/admin/presentation/http/controllers/admin-users.controller';
import { AdminDashboardController } from '@app/admin/presentation/http/controllers/admin-dashboard.controller';
import { AdminConnectorsController } from '@app/admin/presentation/http/controllers/admin-connectors.controller';
import { AdminBillingController } from '@app/admin/presentation/http/controllers/admin-billing.controller';

@Module({
  imports: [
    CqrsModule,
    AuthModule,
    PrismaModule,
    ConnectorModule,
    NodeLibraryModule,
  ],
  controllers: [
    AdminAuditController,
    AdminExecutionsController,
    AdminNodeTypesController,
    AdminUsersController,
    AdminDashboardController,
    AdminConnectorsController,
    AdminBillingController,
  ],
  providers: [
    AdminMutationFieldsGuard,
    AdminReadHandler,
    UpdateSubscriptionPlanHandler,
    { provide: AdminReadPort, useClass: PrismaAdminRead },
    {
      provide: SubscriptionPlanAdminPort,
      useClass: PrismaSubscriptionPlanAdminRepository,
    },
  ],
})
export class AdminModule {}
