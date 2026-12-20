import { Module } from '@nestjs/common';
import { AdminModule } from '../../../libs/admin/src/admin.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { HealthService } from './health.service';
import { DesignerModule } from '@app/designer';
import { PrismaModule } from '@app/database';
import { AuthModule } from '../../../libs/auth/src';
import { NodeLibraryModule } from '../../../libs/node-library/src';
import { ConnectorModule } from '../../../libs/connector/src';
import { IntegrationsModule } from '@app/integrations';
import { ExecutionModule } from '@app/execution';
import { TriggersModule } from '@app/triggers';
import { SubscriptionModule } from '@app/subscription';
import { PaymentModule } from '@app/payment';
import { NotificationsModule } from '@app/notifications/notifications.module';

@Module({
  imports: [
    AdminModule,
    DesignerModule,
    PrismaModule,
    AuthModule,
    NodeLibraryModule,
    ConnectorModule,
    IntegrationsModule,
    ExecutionModule,
    TriggersModule,
    SubscriptionModule,
    PaymentModule,
    NotificationsModule,
  ],
  controllers: [AppController],
  providers: [AppService, HealthService],
})
export class AppModule {}
