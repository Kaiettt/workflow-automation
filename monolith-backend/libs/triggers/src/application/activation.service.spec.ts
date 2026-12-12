import { BadRequestException } from '@nestjs/common';
import { ActivationService } from './activation.service';

describe('ActivationService - Schedule Trigger (SCN-01..SCN-04)', () => {
  const workflow = {
    id: 'wf-1',
    ownerId: 'user-1',
    active: false,
    currentVersionId: 'ver-1',
  };

  function setup(
    definition: unknown,
    wfOverrides: Partial<typeof workflow> = {},
  ) {
    const wf = { ...workflow, ...wfOverrides };
    const registry = {
      trigger: jest.fn().mockReturnValue(undefined),
    };
    const repository = {
      findWorkflow: jest.fn().mockResolvedValue(wf),
      findVersionDefinition: jest.fn().mockResolvedValue(definition),
      listenersOfWorkflow: jest.fn().mockResolvedValue([]),
      listenersOfEndpoint: jest.fn().mockResolvedValue([]),
      replaceListeners: jest.fn().mockResolvedValue(undefined),
      setActive: jest.fn().mockResolvedValue(undefined),
    };
    const registrar = {
      prepare: jest.fn(),
      register: jest.fn(),
      cleanup: jest.fn(),
    };
    const vault = {};
    const scheduleRegistrar = {
      syncWorkflowSchedules: jest.fn().mockResolvedValue(undefined),
      removeWorkflowSchedules: jest.fn().mockResolvedValue(undefined),
    };

    const service = new ActivationService(
      registry as never,
      repository as never,
      registrar as never,
      vault as never,
      scheduleRegistrar as never,
    );

    return { service, repository, scheduleRegistrar, wf };
  }

  it('activates a schedule-only workflow and syncs its schedulers (SCN-01)', async () => {
    const { service, repository, scheduleRegistrar } = setup({
      nodes: [
        {
          id: 'sched-1',
          type: 'triggerNode',
          data: {
            key: 'trigger.schedule',
            config: {
              mode: 'interval',
              intervalValue: 5,
              intervalUnit: 'minutes',
            },
          },
        },
      ],
    });

    const state = await service.activate('wf-1', 'user-1');

    expect(state).toEqual({ active: true, versionId: 'ver-1' });
    expect(scheduleRegistrar.syncWorkflowSchedules).toHaveBeenCalledWith(
      'wf-1',
      'ver-1',
      [
        {
          id: 'sched-1',
          config: {
            mode: 'interval',
            intervalValue: 5,
            intervalUnit: 'minutes',
          },
        },
      ],
    );
    expect(repository.setActive).toHaveBeenCalledWith('wf-1', true);
  });

  it('deactivates an active schedule workflow and removes its schedulers (SCN-02)', async () => {
    const { service, repository, scheduleRegistrar } = setup(
      { nodes: [] },
      { active: true },
    );

    const state = await service.deactivate('wf-1', 'user-1');

    expect(state).toEqual({ active: false, versionId: null });
    expect(scheduleRegistrar.removeWorkflowSchedules).toHaveBeenCalledWith(
      'wf-1',
    );
    expect(repository.setActive).toHaveBeenCalledWith('wf-1', false);
  });

  it('updates schedulers when switching active version (SCN-03)', async () => {
    const { service, scheduleRegistrar } = setup(
      {
        nodes: [
          {
            id: 'sched-1',
            type: 'triggerNode',
            data: {
              key: 'trigger.schedule',
              config: {
                mode: 'cron',
                cronExpression: '0 9 * * *',
                timezone: 'UTC',
              },
            },
          },
        ],
      },
      { active: true, currentVersionId: 'ver-2' },
    );

    const result = await service.switchVersion('wf-1');

    expect(result).toEqual({ active: true, versionId: 'ver-2' });
    expect(scheduleRegistrar.syncWorkflowSchedules).toHaveBeenCalledWith(
      'wf-1',
      'ver-2',
      [
        {
          id: 'sched-1',
          config: {
            mode: 'cron',
            cronExpression: '0 9 * * *',
            timezone: 'UTC',
          },
        },
      ],
    );
  });

  it('registers multiple schedule nodes in one workflow (SCN-04)', async () => {
    const { service, scheduleRegistrar } = setup({
      nodes: [
        {
          id: 'sched-1',
          type: 'triggerNode',
          data: {
            key: 'trigger.schedule',
            config: {
              mode: 'interval',
              intervalValue: 5,
              intervalUnit: 'minutes',
            },
          },
        },
        {
          id: 'sched-2',
          type: 'triggerNode',
          data: {
            key: 'trigger.schedule',
            config: {
              mode: 'cron',
              cronExpression: '0 9 * * 1-5',
              timezone: 'UTC',
            },
          },
        },
      ],
    });

    await service.activate('wf-1', 'user-1');

    expect(scheduleRegistrar.syncWorkflowSchedules).toHaveBeenCalledWith(
      'wf-1',
      'ver-1',
      expect.arrayContaining([
        expect.objectContaining({ id: 'sched-1' }),
        expect.objectContaining({ id: 'sched-2' }),
      ]),
    );
  });

  it('rejects activation when workflow has only manual trigger', async () => {
    const { service } = setup({
      nodes: [
        {
          id: 'man-1',
          type: 'triggerNode',
          data: { key: 'trigger.manual', config: {} },
        },
      ],
    });

    await expect(service.activate('wf-1', 'user-1')).rejects.toThrow(
      BadRequestException,
    );
  });
});
