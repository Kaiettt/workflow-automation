import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import { PrismaService } from '@app/database/prisma/prisma.service';
import { UserRole } from '@app/auth/domain/enums/user-role.enum';
import { ListExecutionsHandler } from '@app/execution/application/queries/list-executions/list-executions.query';
import { PrismaExecutionRepository } from '@app/execution/infrastructure/persistence/prisma-execution.repository';
import { ExecutionController } from '@app/execution/presentation/http/execution.controller';
import { ListExecutionsDto } from '@app/execution/presentation/http/dtos/list-executions.dto';

jest.mock('@app/auth/infrastructure/guards/jwt-auth.guard', () => ({
  JwtAuthGuard: class JwtAuthGuard {},
}));

const workflowId = '078a973b-71bb-421b-bec3-ab185edb0362';
const from = '2026-12-01T07:00:00.000Z';
const to = '2026-12-02T07:00:00.000Z';

describe('Client execution history filters', () => {
  const findMany = jest.fn().mockResolvedValue([]);
  const repository = new PrismaExecutionRepository({
    execution: { findMany },
  } as unknown as PrismaService);
  const handler = new ListExecutionsHandler(repository);
  const controller = new ExecutionController(
    {} as never,
    { execute: handler.execute.bind(handler) } as unknown as QueryBus,
    {} as never,
  );
  const pipe = new ValidationPipe({ whitelist: true, transform: true });

  async function list(params: Record<string, string | undefined>) {
    const query = (await pipe.transform(
      { workflow_id: workflowId, ...params },
      {
        type: 'query',
        metatype: ListExecutionsDto,
      },
    )) as ListExecutionsDto;
    return controller.list(query, {
      id: 'owner-1',
      name: 'Owner',
      email: 'owner@example.test',
      role: UserRole.CLIENT,
    });
  }

  beforeEach(() => findMany.mockClear());

  it('applies status and the half-open queue-time range before pagination (AC-109, AC-110)', async () => {
    await list({ status: 'FAILED', from, to, limit: '1' });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          workflowId,
          workflow: { is: { ownerId: 'owner-1' } },
          status: 'FAILED',
          queuedAt: { gte: new Date(from), lt: new Date(to) },
        },
        take: 2,
      }),
    );
  });

  it.each([{ status: 'TYPO' }, { from: 'not-a-date' }, { from: to, to: from }])(
    'rejects invalid filters before querying (AC-109, AC-110)',
    async (params) => {
      await expect(list(params)).rejects.toBeInstanceOf(BadRequestException);
      expect(findMany).not.toHaveBeenCalled();
    },
  );
});
