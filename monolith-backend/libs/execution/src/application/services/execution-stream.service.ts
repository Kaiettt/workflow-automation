import { Injectable, MessageEvent } from '@nestjs/common';
import { SessionAccessPort } from '@app/auth/application/session-access.port';
import { QueryBus } from '@nestjs/cqrs';
import { Observable, Subscriber } from 'rxjs';
import { GetExecutionQuery } from '../queries/get-execution/get-execution.query';
import { ExecutionEventPublisher } from '../ports/execution-event-publisher.port';
import { isTerminalExecutionState } from '../../domain/constants/execution.constants';

@Injectable()
export class ExecutionStreamService {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly eventPublisher: ExecutionEventPublisher,
    private readonly access: SessionAccessPort,
  ) {}

  createStream(
    executionId: string,
    userId: string,
    sessionVersion?: number,
  ): Observable<MessageEvent> {
    return new Observable<MessageEvent>((subscriber) => {
      const subscription = new ExecutionStreamSubscription(
        this.queryBus,
        this.eventPublisher,
        this.access,
        subscriber,
        executionId,
        userId,
        sessionVersion,
      );
      void subscription.start();
      return () => subscription.stop();
    });
  }
}

class ExecutionStreamSubscription {
  private stopped = false;
  private unsubscribe: (() => void) | undefined;
  private heartbeat: NodeJS.Timeout | undefined;

  constructor(
    private readonly queryBus: QueryBus,
    private readonly eventPublisher: ExecutionEventPublisher,
    private readonly access: SessionAccessPort,
    private readonly subscriber: Subscriber<MessageEvent>,
    private readonly executionId: string,
    private readonly userId: string,
    private readonly sessionVersion?: number,
  ) {}

  async start(): Promise<void> {
    try {
      if (!(await this.isSessionCurrent())) {
        this.complete();
        return;
      }

      const snapshot: unknown = await this.queryBus.execute(
        new GetExecutionQuery(this.executionId, this.userId),
      );
      if (this.isStopped()) return;

      if (!(await this.isSessionCurrent())) {
        this.complete();
        return;
      }

      this.sendSnapshot(snapshot);
      if (this.isTerminalSnapshot(snapshot)) {
        this.complete();
        return;
      }

      this.subscribeToEvents();
      this.startHeartbeat();
    } catch (error) {
      this.subscriber.error(error);
      this.stop();
    }
  }

  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    this.unsubscribe?.();
    if (this.heartbeat) clearInterval(this.heartbeat);
  }

  private complete(): void {
    this.subscriber.complete();
    this.stop();
  }

  private isStopped(): boolean {
    return this.stopped || this.subscriber.closed;
  }

  private isSessionCurrent(): Promise<boolean> {
    return this.access.isCurrent(this.userId, this.sessionVersion);
  }

  private sendSnapshot(snapshot: unknown): void {
    this.subscriber.next({
      type: 'execution.snapshot',
      data: {
        event: 'execution.snapshot',
        executionId: this.executionId,
        payload: snapshot,
        ts: new Date().toISOString(),
      },
    });
  }

  private isTerminalSnapshot(snapshot: unknown): boolean {
    return Boolean(
      snapshot &&
      typeof snapshot === 'object' &&
      'status' in snapshot &&
      isTerminalExecutionState('execution.snapshot', snapshot.status),
    );
  }

  private subscribeToEvents(): void {
    this.unsubscribe = this.eventPublisher.subscribe(
      this.executionId,
      (event) => {
        void this.handleEvent(event);
      },
    );
  }

  private async handleEvent(event: {
    event: string;
    status?: unknown;
  }): Promise<void> {
    try {
      if (!(await this.isSessionCurrent())) {
        this.complete();
        return;
      }
      if (this.isStopped()) return;

      this.subscriber.next({ type: event.event, data: event });
      if (isTerminalExecutionState(event.event, event.status)) {
        this.complete();
      }
    } catch {
      this.complete();
    }
  }

  private startHeartbeat(): void {
    this.heartbeat = setInterval(() => {
      void this.sendHeartbeat();
    }, 15000);
  }

  private async sendHeartbeat(): Promise<void> {
    try {
      if (!(await this.isSessionCurrent())) {
        this.complete();
        return;
      }
      if (!this.isStopped()) {
        this.subscriber.next({
          type: 'heartbeat',
          data: { ts: new Date().toISOString() },
        });
      }
    } catch {
      this.complete();
    }
  }
}
