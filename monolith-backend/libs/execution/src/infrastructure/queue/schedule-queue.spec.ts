import { createHash } from 'crypto';
import { Job, Queue } from 'bullmq';
import {
  BullMqScheduleRegistrar,
  ScheduledTickJob,
} from './schedule-queue.module';
import { ScheduleProcessor } from './schedule.processor';
import { TriggerType } from '../../domain/constants/execution.constants';

describe('Schedule Queue & Processor (SCN-06, SCN-07)', () => {
  describe('BullMqScheduleRegistrar', () => {
    it('upserts interval and cron job schedulers and removes stale ones for the workflow', async () => {
      const queue = {
        getJobSchedulers: jest
          .fn()
          .mockResolvedValue([
            { key: 'schedule:wf-1:old-node' },
            { key: 'schedule:wf-2:other-node' },
          ]),
        removeJobScheduler: jest.fn().mockResolvedValue(true),
        upsertJobScheduler: jest.fn().mockResolvedValue({}),
      } as unknown as Queue;

      const registrar = new BullMqScheduleRegistrar(queue);
      await registrar.syncWorkflowSchedules('wf-1', 'ver-2', [
        {
          id: 'n-interval',
          config: {
            mode: 'interval',
            intervalValue: 5,
            intervalUnit: 'minutes',
          },
        },
        {
          id: 'n-cron',
          config: {
            mode: 'cron',
            cronExpression: '0 9 * * 1-5',
            timezone: 'Asia/Ho_Chi_Minh',
          },
        },
      ]);

      expect(queue.removeJobScheduler).toHaveBeenCalledTimes(1);
      expect(queue.removeJobScheduler).toHaveBeenCalledWith(
        'schedule:wf-1:old-node',
      );
      expect(queue.upsertJobScheduler).toHaveBeenCalledWith(
        'schedule:wf-1:n-interval',
        { every: 300_000 },
        expect.objectContaining({
          name: 'tick',
          data: {
            workflowId: 'wf-1',
            versionId: 'ver-2',
            nodeId: 'n-interval',
            mode: 'interval',
            timezone: 'UTC',
          },
        }),
      );
      expect(queue.upsertJobScheduler).toHaveBeenCalledWith(
        'schedule:wf-1:n-cron',
        { pattern: '0 9 * * 1-5', tz: 'Asia/Ho_Chi_Minh' },
        expect.objectContaining({
          name: 'tick',
          data: {
            workflowId: 'wf-1',
            versionId: 'ver-2',
            nodeId: 'n-cron',
            mode: 'cron',
            timezone: 'Asia/Ho_Chi_Minh',
          },
        }),
      );
    });

    it('removes all schedulers belonging to a workflow on removeWorkflowSchedules', async () => {
      const queue = {
        getJobSchedulers: jest
          .fn()
          .mockResolvedValue([
            { key: 'schedule:wf-1:n1' },
            { key: 'schedule:wf-1:n2' },
            { key: 'schedule:wf-2:n1' },
          ]),
        removeJobScheduler: jest.fn().mockResolvedValue(true),
      } as unknown as Queue;

      const registrar = new BullMqScheduleRegistrar(queue);
      await registrar.removeWorkflowSchedules('wf-1');

      expect(queue.removeJobScheduler).toHaveBeenCalledTimes(2);
      expect(queue.removeJobScheduler).toHaveBeenCalledWith('schedule:wf-1:n1');
      expect(queue.removeJobScheduler).toHaveBeenCalledWith('schedule:wf-1:n2');
    });
  });

  describe('ScheduleProcessor', () => {
    const mockVersion = {
      id: 'ver-1',
      workflowId: 'wf-1',
      definition: { nodes: [], edges: [] },
      workflowOwnerId: 'owner-1',
    };

    it('enqueues a SCHEDULE execution with payload and idempotencyKey when workflow is active (SCN-06)', async () => {
      const prisma = {
        workflow: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'wf-1',
            active: true,
            currentVersionId: 'ver-1',
          }),
        },
      };
      const repository = {
        findVersion: jest.fn().mockResolvedValue(mockVersion),
      };
      const executionStarter = {
        start: jest.fn().mockResolvedValue({ id: 'exec-1' }),
      };
      const registrar = {
        removeWorkflowSchedules: jest.fn(),
      };

      const processor = new ScheduleProcessor(
        prisma as never,
        repository as never,
        executionStarter as never,
        registrar as never,
      );

      const tickTs = Date.parse('2026-12-05T09:00:00.000Z');
      await processor.process({
        timestamp: tickTs,
        data: {
          workflowId: 'wf-1',
          versionId: 'ver-1',
          nodeId: 'sched-1',
          mode: 'cron',
          timezone: 'Asia/Ho_Chi_Minh',
        },
      } as Job<ScheduledTickJob>);

      const expectedDigest = createHash('sha256')
        .update('wf-1:ver-1:sched-1:2026-12-05T09:00:00.000Z')
        .digest('hex');
      expect(executionStarter.start).toHaveBeenCalledWith({
        version: mockVersion,
        triggerType: TriggerType.SCHEDULE,
        triggeredById: null,
        triggerItems: [
          {
            json: {
              timestamp: expect.any(String),
              scheduledAt: '2026-12-05T09:00:00.000Z',
              timezone: 'Asia/Ho_Chi_Minh',
              mode: 'cron',
            },
          },
        ],
        idempotencyKey: `schedule:${expectedDigest}`,
      });
      expect(`schedule:${expectedDigest}`.length).toBeLessThanOrEqual(128);
      expect(registrar.removeWorkflowSchedules).not.toHaveBeenCalled();
    });

    it('skips execution and cleans up schedulers when workflow is inactive (SCN-07)', async () => {
      const prisma = {
        workflow: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'wf-1',
            active: false,
            currentVersionId: 'ver-1',
          }),
        },
      };
      const repository = { findVersion: jest.fn() };
      const executionStarter = { start: jest.fn() };
      const registrar = {
        removeWorkflowSchedules: jest.fn().mockResolvedValue(undefined),
      };

      const processor = new ScheduleProcessor(
        prisma as never,
        repository as never,
        executionStarter as never,
        registrar as never,
      );

      await processor.process({
        timestamp: Date.now(),
        data: {
          workflowId: 'wf-1',
          versionId: 'ver-1',
          nodeId: 'sched-1',
          mode: 'interval',
          timezone: 'UTC',
        },
      } as Job<ScheduledTickJob>);

      expect(executionStarter.start).not.toHaveBeenCalled();
      expect(registrar.removeWorkflowSchedules).toHaveBeenCalledWith('wf-1');
    });
  });
});
