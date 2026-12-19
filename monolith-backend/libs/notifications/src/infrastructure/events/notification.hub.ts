import { Injectable } from '@nestjs/common';
import {
  NotificationEventPublisher,
  NotificationUpdate,
} from '../../application/ports/notification-event-publisher.port';

@Injectable()
export class NotificationHub extends NotificationEventPublisher {
  private readonly listeners = new Map<
    string,
    Set<(update: NotificationUpdate) => void>
  >();

  subscribe(
    userId: string,
    listener: (update: NotificationUpdate) => void,
  ): () => void {
    const listeners = this.listeners.get(userId) ?? new Set();
    listeners.add(listener);
    this.listeners.set(userId, listeners);
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) this.listeners.delete(userId);
    };
  }

  publish(userId: string, update: NotificationUpdate): void {
    for (const listener of this.listeners.get(userId) ?? []) listener(update);
  }
}
