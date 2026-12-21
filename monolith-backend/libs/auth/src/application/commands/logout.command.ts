import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { UserRepository } from '../../domain/repositories/user.repository';

export class LogoutCommand {
  constructor(
    readonly userId: string,
    readonly sessionVersion: number,
  ) {}
}

@CommandHandler(LogoutCommand)
export class LogoutHandler implements ICommandHandler<LogoutCommand> {
  constructor(private readonly users: UserRepository) {}

  execute(command: LogoutCommand): Promise<void> {
    return this.users.invalidateSession(command.userId, command.sessionVersion);
  }
}
