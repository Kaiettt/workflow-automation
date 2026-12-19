import { NotificationRecord } from '../../domain/notification.types';

export type NotificationUpdate =
  | {
      readonly event: 'notification.created';
      readonly notification: NotificationRecord;
    }
  | {
      readonly event: 'notification.read';
      readonly notificationId: string;
      readonly readAt: string;
    }
  | { readonly event: 'notification.all-read'; readonly readAt: string };

export abstract class NotificationEventPublisher {
  abstract publish(userId: string, update: NotificationUpdate): void;
  abstract subscribe(
    userId: string,
    listener: (update: NotificationUpdate) => void,
  ): () => void;
}
