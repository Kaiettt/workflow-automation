import { Prisma } from '@prisma/client';
import { PrismaService } from '@app/database/prisma/prisma.service';
import { WorkflowVersion } from '@app/designer/domain/entities/workflow-version.entity';
import { WorkflowVersionConflictError } from '@app/designer/domain/repositories/workflow-version-conflict.error';
import { PrismaWorkflowVersionRepository } from '@app/designer/infrastructure/persistence/prisma-workflow-version.repository';

const version = WorkflowVersion.create({
  workflowId: 'workflow-1',
  versionNumber: 2,
  definition: { nodes: [], edges: [] },
  publishedById: 'user-1',
});

function setup() {
  const createOperation = {};
  const updateOperation = {};
  const create = jest.fn().mockReturnValue(createOperation);
  const update = jest.fn().mockReturnValue(updateOperation);
  const transaction = jest.fn().mockResolvedValue([]);
  const repository = new PrismaWorkflowVersionRepository({
    workflowVersion: { create },
    workflow: { update },
    $transaction: transaction,
  } as unknown as PrismaService);
  return {
    repository,
    create,
    update,
    transaction,
    createOperation,
    updateOperation,
  };
}

it('commits the immutable version and current pointer together (AC-111)', async () => {
  const {
    repository,
    create,
    update,
    transaction,
    createOperation,
    updateOperation,
  } = setup();
  await repository.saveAsCurrent(version);
  expect(create).toHaveBeenCalledWith({
    data: expect.objectContaining({ id: version.id, versionNumber: 2 }),
  });
  expect(update).toHaveBeenCalledWith({
    where: { id: version.workflowId },
    data: { currentVersionId: version.id },
  });
  expect(transaction).toHaveBeenCalledWith([createOperation, updateOperation]);
});

it('maps only a collision on the version number to a publish conflict (AC-111)', async () => {
  const { repository, transaction } = setup();
  const versionConflict = new Prisma.PrismaClientKnownRequestError(
    'duplicate version',
    {
      code: 'P2002',
      clientVersion: 'test',
      meta: { target: ['workflow_id', 'version_number'] },
    },
  );
  const unexpected = new Prisma.PrismaClientKnownRequestError('duplicate id', {
    code: 'P2002',
    clientVersion: 'test',
    meta: { target: ['id'] },
  });
  transaction
    .mockRejectedValueOnce(versionConflict)
    .mockRejectedValueOnce(unexpected);
  await expect(repository.saveAsCurrent(version)).rejects.toBeInstanceOf(
    WorkflowVersionConflictError,
  );
  await expect(repository.saveAsCurrent(version)).rejects.toBe(unexpected);
});
