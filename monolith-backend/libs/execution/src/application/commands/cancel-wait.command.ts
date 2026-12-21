import { ConflictException } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { WaitStore } from '../ports/wait-store';
import {
  ExecutionEventPublisher,
  publishExecutionEventSafely,
} from '../ports/execution-event-publisher.port';
export class CancelWaitCommand {
  constructor(
    readonly id: string,
    readonly ownerId: string,
  ) {}
}
@CommandHandler(CancelWaitCommand)
export class CancelWaitHandler implements ICommandHandler<CancelWaitCommand> {
  constructor(
    private readonly waits: WaitStore,
    private readonly events: ExecutionEventPublisher,
  ) {}
  async execute({ id, ownerId }: CancelWaitCommand) {
    if (!(await this.waits.cancel(id, ownerId)))
      throw new ConflictException('Không có lượt chờ có thể hủy.');
    const ts = new Date().toISOString();
    await publishExecutionEventSafely(this.events, {
      event: 'execution.cancelled',
      executionId: id,
      status: 'CANCELLED',
      finishedAt: ts,
      ts,
    });
    return { id, status: 'CANCELLED' };
  }
}
