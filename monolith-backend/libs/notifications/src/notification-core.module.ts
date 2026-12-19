import { Module } from '@nestjs/common';
import { PrismaModule } from '@app/database';
import { NotificationEventPublisher } from './application/ports/notification-event-publisher.port';
import {
  NotificationService,
  NOTIFICATION_REPOSITORY,
} from './application/services/notification.service';
import { NotificationHub } from './infrastructure/events/notification.hub';
import { PrismaNotificationRepository } from './infrastructure/persistence/prisma-notification.repository';
import { NotificationWriter } from './application/ports/notification-writer.port';

@Module({
  imports: [PrismaModule],
  providers: [
    { provide: NotificationEventPublisher, useClass: NotificationHub },
    NotificationService,
    { provide: NotificationWriter, useExisting: NotificationService },
    {
      provide: NOTIFICATION_REPOSITORY,
      useClass: PrismaNotificationRepository,
    },
  ],
  exports: [
    NotificationService,
    NotificationWriter,
    NotificationEventPublisher,
  ],
})
export class NotificationCoreModule {}
