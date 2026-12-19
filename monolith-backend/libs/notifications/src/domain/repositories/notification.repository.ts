import {
  NotificationInput,
  NotificationPage,
  NotificationRecord,
} from '../notification.types';

export abstract class NotificationRepository {
  abstract create(
    input: NotificationInput,
  ): Promise<{ notification: NotificationRecord; created: boolean }>;
  abstract listInitial(userId: string): Promise<NotificationPage>;
  abstract listOlderRead(
    userId: string,
    cursor: string,
  ): Promise<{
    readonly items: NotificationRecord[];
    readonly nextCursor: string | null;
  }>;
  abstract markRead(
    userId: string,
    id: string,
  ): Promise<NotificationRecord | null>;
  abstract markAllRead(userId: string): Promise<number>;
}
