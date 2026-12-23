import { Injectable, MessageEvent } from '@nestjs/common';
import { SessionAccessPort } from '@app/auth/application/session-access.port';
import { Observable, Subscriber } from 'rxjs';
import {
  NotificationEventPublisher,
  NotificationUpdate,
} from '../../application/ports/notification-event-publisher.port';

const SSE_KEEP_ALIVE_INTERVAL_MS = 15_000;

interface NotificationStreamState {
  closed: boolean;
  unsubscribe: () => void;
  keepAliveTimer?: ReturnType<typeof setInterval>;
}

@Injectable()
export class NotificationStreamService {
  constructor(
    private readonly publisher: NotificationEventPublisher,
    private readonly access: SessionAccessPort,
  ) {}

  createStream(
    userId: string,
    sessionVersion?: number,
  ): Observable<MessageEvent> {
    return new Observable<MessageEvent>((subscriber) => {
      const state: NotificationStreamState = {
        closed: false,
        unsubscribe: () => {},
      };
      const cleanup = () => this.cleanupStream(state);

      this.startKeepAlivePing(
        subscriber,
        state,
        cleanup,
        userId,
        sessionVersion,
      );
      void this.startSubscription(
        subscriber,
        state,
        cleanup,
        userId,
        sessionVersion,
      );

      return cleanup;
    });
  }

  private startKeepAlivePing(
    subscriber: Subscriber<MessageEvent>,
    state: NotificationStreamState,
    cleanup: () => void,
    userId: string,
    sessionVersion?: number,
  ): void {
    state.keepAliveTimer = setInterval(() => {
      void this.sendKeepAlivePing(
        subscriber,
        state,
        cleanup,
        userId,
        sessionVersion,
      );
    }, SSE_KEEP_ALIVE_INTERVAL_MS);
  }

  private async sendKeepAlivePing(
    subscriber: Subscriber<MessageEvent>,
    state: NotificationStreamState,
    cleanup: () => void,
    userId: string,
    sessionVersion?: number,
  ): Promise<void> {
    try {
      if (!(await this.ensureSessionCurrent(userId, sessionVersion))) {
        subscriber.complete();
        cleanup();
        return;
      }
      if (!state.closed && !subscriber.closed) {
        subscriber.next({
          type: 'heartbeat',
          data: { ts: new Date().toISOString() },
        });
      }
    } catch {
      subscriber.complete();
      cleanup();
    }
  }

  private async startSubscription(
    subscriber: Subscriber<MessageEvent>,
    state: NotificationStreamState,
    cleanup: () => void,
    userId: string,
    sessionVersion?: number,
  ): Promise<void> {
    try {
      const current = await this.ensureSessionCurrent(userId, sessionVersion);
      if (!current || state.closed || subscriber.closed) {
        subscriber.complete();
        cleanup();
        return;
      }

      state.unsubscribe = this.publisher.subscribe(userId, (update) => {
        void this.sendNotificationUpdate(
          subscriber,
          state,
          cleanup,
          update,
          userId,
          sessionVersion,
        );
      });
    } catch {
      subscriber.complete();
      cleanup();
    }
  }

  private async sendNotificationUpdate(
    subscriber: Subscriber<MessageEvent>,
    state: NotificationStreamState,
    cleanup: () => void,
    update: NotificationUpdate,
    userId: string,
    sessionVersion?: number,
  ): Promise<void> {
    try {
      if (!(await this.ensureSessionCurrent(userId, sessionVersion))) {
        subscriber.complete();
        cleanup();
        return;
      }
      if (!state.closed && !subscriber.closed) {
        subscriber.next({ type: update.event, data: update });
      }
    } catch {
      subscriber.complete();
      cleanup();
    }
  }

  private ensureSessionCurrent(
    userId: string,
    sessionVersion?: number,
  ): Promise<boolean> {
    return this.access.isCurrent(userId, sessionVersion);
  }

  private cleanupStream(state: NotificationStreamState): void {
    if (state.closed) return;
    state.closed = true;
    state.unsubscribe();
    if (state.keepAliveTimer) clearInterval(state.keepAliveTimer);
  }
}
