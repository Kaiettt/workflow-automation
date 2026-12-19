import { Injectable, MessageEvent } from '@nestjs/common';
import { SessionAccessPort } from '@app/auth/application/session-access.port';
import { Observable } from 'rxjs';
import { NotificationEventPublisher } from '../../application/ports/notification-event-publisher.port';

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
      let closed = false;
      let unsubscribe: () => void = () => {};
      const cleanup = () => {
        if (closed) return;
        closed = true;
        unsubscribe();
        clearInterval(heartbeat);
      };
      const send = async () => {
        if (!(await this.access.isCurrent(userId, sessionVersion))) {
          subscriber.complete();
          cleanup();
        }
      };
      const heartbeat = setInterval(() => {
        void send()
          .then(() => {
            if (!closed && !subscriber.closed) {
              subscriber.next({
                type: 'heartbeat',
                data: { ts: new Date().toISOString() },
              });
            }
          })
          .catch(() => {
            subscriber.complete();
            cleanup();
          });
      }, 15000);
      void this.access
        .isCurrent(userId, sessionVersion)
        .then((current) => {
          if (!current || closed || subscriber.closed) {
            subscriber.complete();
            cleanup();
            return;
          }
          unsubscribe = this.publisher.subscribe(userId, (update) => {
            void send()
              .then(() => {
                if (!closed && !subscriber.closed)
                  subscriber.next({ type: update.event, data: update });
              })
              .catch(() => {
                subscriber.complete();
                cleanup();
              });
          });
        })
        .catch(() => {
          subscriber.complete();
          cleanup();
        });
      return cleanup;
    });
  }
}
