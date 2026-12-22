import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { BadRequestException } from '@nestjs/common';
import { ExecutionStatus } from '../../../domain/constants/execution.constants';
import { ExecutionHistoryPage } from '../../../domain/models/execution.types';
import { ExecutionRepository } from '../../../domain/repositories/execution.repository';

export class ListExecutionsQuery {
  constructor(
    readonly workflowId: string,
    readonly ownerId: string,
    readonly workflowVersionId: string | undefined,
    readonly cursor: string | undefined,
    readonly limit: number,
    readonly status?: ExecutionStatus,
    readonly from?: Date,
    readonly to?: Date,
  ) {}
}

@QueryHandler(ListExecutionsQuery)
export class ListExecutionsHandler implements IQueryHandler<ListExecutionsQuery> {
  constructor(private readonly repository: ExecutionRepository) {}

  execute(query: ListExecutionsQuery): Promise<ExecutionHistoryPage> {
    if (query.from && query.to && query.from >= query.to) {
      throw new BadRequestException(
        'The end of the execution range must follow its start.',
      );
    }

    return this.repository.listExecutionHistoryForOwner({
      workflowId: query.workflowId,
      ownerId: query.ownerId,
      workflowVersionId: query.workflowVersionId,
      cursor: query.cursor,
      limit: query.limit,
      status: query.status,
      from: query.from,
      to: query.to,
    });
  }
}
