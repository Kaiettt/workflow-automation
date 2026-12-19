import { NotificationInput } from '../../domain/notification.types';

export abstract class NotificationWriter {
  abstract create(input: NotificationInput): Promise<void>;
}
