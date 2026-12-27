import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { Queue, Worker, Job } from 'bullmq';
import { PrismaService } from '@app/database';
import { PrismaExecutionRepository } from '@app/execution/infrastructure/persistence/prisma-execution.repository';
import { PrismaWaitStore } from '@app/execution/infrastructure/persistence/prisma-wait-store';
import { ExecutionProcessor } from '@app/execution/infrastructure/queue/execution.processor';
import { BullMqExecutionQueue } from '@app/execution/infrastructure/queue/execution-queue.module';
import { QueuedExecutionJob } from '@app/execution/application/ports/execution-queue.port';
import { WorkflowEngine } from '@app/execution/application/services/workflow-engine';
import { WaitExecutor } from '@app/execution/application/executors/wait-executor';
import { PassThroughTriggerExecutor } from '@app/execution/application/executors/pass-through-trigger-executor';
import { AggregateExecutor } from '@app/execution/application/executors/aggregate-executor';

const enabled =
  !!process.env.WAIT_TEST_REDIS_PORT &&
  !!process.env.DATABASE_URL?.includes('@127.0.0.1:');
(enabled ? describe : describe.skip)(
  'Wait with local PostgreSQL and Redis',
  () => {
    const connection = {
      host: '127.0.0.1',
      port: Number(process.env.WAIT_TEST_REDIS_PORT),
    };
    const name = 'wait-' + randomUUID();
    let db: PrismaService;
    let queue: Queue;
    let store: PrismaWaitStore;
    let repo: PrismaExecutionRepository;
    let userId: string, workflowId: string, versionId: string;
    const data = [{ json: { id: 1 } }, { json: { id: 2 } }];
    const steps = [
      new PassThroughTriggerExecutor('trigger.test'),
      new WaitExecutor(),
      new AggregateExecutor(),
    ];
    beforeAll(async () => {
      db = new PrismaClient() as PrismaService;
      queue = new Queue(name, { connection });
      store = new PrismaWaitStore(db);
      repo = new PrismaExecutionRepository(db);
      userId = (
        await db.user.create({
          data: { name: 'wait test', email: randomUUID() + '@example.com' },
        })
      ).id;
      workflowId = (
        await db.workflow.create({
          data: { name: 'wait test', ownerId: userId },
        })
      ).id;
      const nodes = ['trigger.test', 'control.wait', 'data.aggregate'].map(
        (key, index) => ({
          id: String(index),
          data: { key, config: index === 1 ? { durationSeconds: 2 } : {} },
        }),
      );
      const definition = {
        nodes,
        edges: [
          { source: '0', target: '1' },
          { source: '1', target: '2' },
        ],
      };
      versionId = (
        await db.workflowVersion.create({
          data: {
            workflowId,
            publishedById: userId,
            versionNumber: 1,
            definition,
          },
        })
      ).id;
    });
    afterAll(async () => {
      await queue.close();
      await db.execution.deleteMany({ where: { workflowId } });
      await db.workflow.update({
        where: { id: workflowId },
        data: { currentVersionId: null },
      });
      await db.workflow.delete({ where: { id: workflowId } });
      await db.user.delete({ where: { id: userId } });
      await db.$disconnect();
    });
    async function start() {
      const startedAt = new Date();
      return db.execution.create({
        data: {
          workflowId,
          workflowVersionId: versionId,
          triggerType: 'MANUAL',
          status: 'RUNNING',
          startedAt,
        },
      });
    }
    it('W01 W04 recovers a missing job on a new worker without replay', async () => {
      const row = await start();
      const version = await repo.findVersion(versionId);
      if (!version || !row.startedAt) throw new Error();
      const first = WorkflowEngine.create(
        repo,
        steps,
        undefined,
        undefined,
        undefined,
        store,
      );
      expect(await first.run(row.id, version, data, row.startedAt)).toBe(
        'WAITING',
      );
      const replacement = await db.workflowVersion.create({
        data: {
          workflowId,
          publishedById: userId,
          versionNumber: 2,
          definition: { nodes: [], edges: [] },
        },
      });
      await db.workflow.update({
        where: { id: workflowId },
        data: { currentVersionId: replacement.id },
      });
      const paused = await db.execution.findUniqueOrThrow({
        where: { id: row.id },
      });
      expect(paused.finishedAt).toBeNull();
      expect(paused.waitState).not.toContain('trigger.test');
      expect(await store.claim(row.id, paused.waitToken!)).toBeNull();
      await db.execution.update({
        where: { id: row.id },
        data: { wakeAt: new Date(Date.now() - 100) },
      });
      const adapter = new BullMqExecutionQueue(queue);
      const processor = new ExecutionProcessor(
        repo,
        WorkflowEngine.create(
          repo,
          steps,
          undefined,
          undefined,
          undefined,
          store,
          adapter,
        ),
        undefined,
        store,
        adapter,
      );
      const worker = new Worker<QueuedExecutionJob>(
        name,
        (job) => processor.process(job),
        { connection },
      );
      try {
        const done = new Promise<unknown>((resolve, reject) => {
          worker.once('completed', (_, result: unknown) => resolve(result));
          worker.once('failed', (_, error) => reject(error));
        });
        const heartbeat = jest.spyOn(store, 'heartbeat');
        await processor.recoverWaits();
        expect(await done).toBe('SUCCESS');
        expect(heartbeat).not.toHaveBeenCalled();
        const result = await repo.findExecutionResult(row.id);
        expect(result?.nodeLogs).toHaveLength(3);
        expect(
          result?.nodeLogs.find((log) => log.nodeId === '2')?.output,
        ).toEqual([{ json: { items: data.map((i) => i.json) } }]);
        expect(await store.claim(row.id, paused.waitToken!)).toBeNull();
      } finally {
        await worker.close();
      }
    }, 20000);
    it('W02 claims once and rejects stale jobs and unauthorized cancellation', async () => {
      const { id } = await start();
      const snapshot = { next: 2, nodeId: '1', groups: [], runs: [] };
      const a = await store.pause(id, versionId, new Date(0), snapshot);
      const token = a.waitToken!;
      const claims = await Promise.all([
        store.claim(id, token),
        store.claim(id, token),
      ]);
      expect(claims.filter(Boolean)).toHaveLength(1);
      const b = await store.pause(id, versionId, new Date(0), snapshot);
      expect(await store.claim(id, token)).toBeNull();
      expect(await store.cancel(id, randomUUID())).toBe(false);
      expect(await store.cancel(id, userId)).toBe(true);
      expect(await store.claim(id, b.waitToken!)).toBeNull();
    });
    it('W02 never replays work after a lease expires', async () => {
      const { id } = await start();
      const job = await store.pause(id, versionId, new Date(0), {
        next: 2,
        nodeId: '1',
        runs: [],
        groups: [],
      });
      expect(await store.claim(id, job.waitToken!)).toBeTruthy();
      await db.execution.update({
        where: { id },
        data: { resumeLease: new Date(0) },
      });
      await store.due();
      expect((await repo.findExecutionResult(id))?.status).toBe('FAILED');
      expect(await store.claim(id, job.waitToken!)).toBeNull();
    });
    it('W01 resumes a delayed job through BullMQ after replacing the processor', async () => {
      const { id } = await start();
      const version = await repo.findVersion(versionId);
      const adapter = new BullMqExecutionQueue(queue);
      const engine = () =>
        WorkflowEngine.create(
          repo,
          steps,
          undefined,
          undefined,
          undefined,
          store,
          adapter,
        );
      await engine().run(id, version!, data, new Date());
      const processor = new ExecutionProcessor(
        repo,
        engine(),
        undefined,
        store,
        adapter,
      );
      const worker = new Worker<QueuedExecutionJob>(
        name,
        (job: Job<QueuedExecutionJob>) => processor.process(job),
        { connection },
      );
      try {
        const status = await new Promise<unknown>((resolve, reject) => {
          worker.once('completed', (_, result: unknown) => resolve(result));
          worker.once('failed', (_, error) => reject(error));
        });
        expect(status).toBe('SUCCESS');
        expect((await repo.findExecutionResult(id))?.nodeLogs).toHaveLength(3);
      } finally {
        await worker.close();
      }
    }, 20000);
  },
);
