import type { IPerItemExecutor } from '@app/execution/domain/entities/node-executor';
import { ExecutionRepository } from '@app/execution/domain/repositories/execution.repository';
import { WorkflowEngine } from '@app/execution/application/services/workflow-engine';
import { NotificationType, NotificationWriter } from '@app/notifications';

describe('WorkflowEngine notifications', () => {
  it.each([
    { validDefinition: true, expected: NotificationType.WORKFLOW_SUCCEEDED },
    { validDefinition: false, expected: NotificationType.WORKFLOW_FAILED },
  ])(
    'notifies the workflow owner about terminal execution status',
    async ({ validDefinition, expected }) => {
      const repository = {
        finishExecution: jest.fn().mockResolvedValue(undefined),
        saveNodeLog: jest.fn().mockResolvedValue(undefined),
      } as unknown as ExecutionRepository;
      const notifications: jest.Mocked<Pick<NotificationWriter, 'create'>> = {
        create: jest.fn().mockResolvedValue(undefined),
      };
      const executor: IPerItemExecutor = {
        key: 'notification.test',
        runMode: 'per_item',
        parseConfig: () => ({}),
        executeItem: ({ item }) => Promise.resolve(item.json),
      };
      const engine = WorkflowEngine.create(
        repository,
        [executor],
        { getConfigSchemas: jest.fn().mockResolvedValue(new Map()) },
        undefined,
        notifications,
      );
      const version = {
        id: 'version-1',
        workflowId: 'workflow-1',
        workflowOwnerId: 'owner-1',
        definition: validDefinition
          ? {
              nodes: [
                {
                  id: 'source',
                  data: { key: 'notification.test', config: {} },
                },
                {
                  id: 'target',
                  data: { key: 'notification.test', config: {} },
                },
              ],
              edges: [{ source: 'source', target: 'target' }],
            }
          : null,
      };

      if (expected === NotificationType.WORKFLOW_FAILED) {
        await expect(
          engine.run('execution-1', version, [], new Date()),
        ).rejects.toThrow();
      } else {
        await engine.run(
          'execution-1',
          version,
          [{ json: { test: true } }],
          new Date(),
        );
      }

      expect(notifications.create).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'owner-1',
          idempotencyKey: 'execution:execution-1:terminal',
          type: expected,
          targetId: 'workflow-1',
        }),
      );
    },
  );

  it('does not fail a completed workflow when notification persistence fails', async () => {
    const repository = {
      finishExecution: jest.fn().mockResolvedValue(undefined),
      saveNodeLog: jest.fn().mockResolvedValue(undefined),
    } as unknown as ExecutionRepository;
    const notifications: jest.Mocked<Pick<NotificationWriter, 'create'>> = {
      create: jest
        .fn()
        .mockRejectedValue(new Error('notification store unavailable')),
    };
    const executor: IPerItemExecutor = {
      key: 'notification.test',
      runMode: 'per_item',
      parseConfig: () => ({}),
      executeItem: ({ item }) => Promise.resolve(item.json),
    };
    const engine = WorkflowEngine.create(
      repository,
      [executor],
      { getConfigSchemas: jest.fn().mockResolvedValue(new Map()) },
      undefined,
      notifications,
    );

    await expect(
      engine.run(
        'execution-2',
        {
          id: 'version-1',
          workflowId: 'workflow-1',
          workflowOwnerId: 'owner-1',
          definition: {
            nodes: [
              { id: 'source', data: { key: 'notification.test', config: {} } },
              { id: 'target', data: { key: 'notification.test', config: {} } },
            ],
            edges: [{ source: 'source', target: 'target' }],
          },
        },
        [{ json: { test: true } }],
        new Date(),
      ),
    ).resolves.toBe('SUCCESS');
  });
});
