import { PassThroughTriggerExecutor } from './pass-through-trigger-executor';
import { NodeKeys } from '../../domain/constants/execution.constants';

describe('PassThroughTriggerExecutor', () => {
  it('passes trigger items through for trigger.schedule', async () => {
    const executor = new PassThroughTriggerExecutor(NodeKeys.TRIGGER_SCHEDULE);
    const items = [
      {
        json: {
          timestamp: '2026-12-05T09:00:00.000Z',
          scheduledAt: '2026-12-05T09:00:00.000Z',
          timezone: 'UTC',
          mode: 'cron',
        },
      },
    ];

    const result = await executor.execute({
      items,
      config: {},
      nodeId: 'n1',
      executionId: 'e1',
    } as never);
    expect(result).toEqual(items);
  });

  it('falls back to [{ json: {} }] when no items are provided', async () => {
    const executor = new PassThroughTriggerExecutor(NodeKeys.TRIGGER_SCHEDULE);
    const result = await executor.execute({
      items: [],
      config: {},
      nodeId: 'n1',
      executionId: 'e1',
    } as never);
    expect(result).toEqual([{ json: {} }]);
  });
});
