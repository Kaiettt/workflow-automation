import { Inject, Injectable } from '@nestjs/common';
import { NotificationRepository } from '../../domain/repositories/notification.repository';
import { NotificationInput } from '../../domain/notification.types';
import { NotificationEventPublisher } from '../ports/notification-event-publisher.port';
import { NotificationWriter } from '../ports/notification-writer.port';

export const NOTIFICATION_REPOSITORY = Symbol('NOTIFICATION_REPOSITORY');

@Injectable()
export class NotificationService implements NotificationWriter {
  constructor(
    @Inject(NOTIFICATION_REPOSITORY)
    private readonly repository: NotificationRepository,
    private readonly publisher: NotificationEventPublisher,
  ) {}

  async create(input: NotificationInput): Promise<void> {
    const result = await this.repository.create(input);
    if (result.created) {
      this.publisher.publish(input.userId, {
        event: 'notification.created',
        notification: result.notification,
      });
    }
  }

  listInitial(userId: string) {
    return this.repository.listInitial(userId);
  }

  async listOlderRead(userId: string, cursor: string) {
    return this.repository.listOlderRead(userId, cursor);
  }

  async markRead(userId: string, id: string) {
    const notification = await this.repository.markRead(userId, id);
    if (notification) {
      this.publisher.publish(userId, {
        event: 'notification.read',
        notificationId: notification.id,
        readAt: notification.readAt?.toISOString() ?? new Date().toISOString(),
      });
    }
    return notification;
  }

  async markAllRead(userId: string) {
    const count = await this.repository.markAllRead(userId);
    const readAt = new Date().toISOString();
    this.publisher.publish(userId, { event: 'notification.all-read', readAt });
    return { count, readAt };
  }
}
