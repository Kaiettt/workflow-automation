import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '@app/database';
import { EncryptionUtil } from '@app/shared/utils/encryption.util';
import {
  WaitStore,
  WaitSnapshot,
  ResumeClaim,
} from '../../application/ports/wait-store';
import { QueuedExecutionJob } from '../../application/ports/execution-queue.port';
const WAIT_LEASE_MS = 120_000;
const CLEAR_WAIT_CHECKPOINT = {
  waitState: null,
  waitToken: null,
  wakeAt: null,
  resumeLease: null,
};
function key() {
  const value = process.env.ENCRYPTION_KEY;
  if (!value) throw new Error('Chưa cấu hình khóa lưu trạng thái chờ.');
  return value;
}
function job(
  executionId: string,
  workflowVersionId: string,
  waitToken: string,
  wakeAt: Date,
): QueuedExecutionJob {
  return {
    executionId,
    workflowVersionId,
    waitToken,
    wakeAt: wakeAt.toISOString(),
    queuedAt: new Date().toISOString(),
    triggerItems: [],
  };
}
@Injectable()
export class PrismaWaitStore implements WaitStore {
  constructor(private readonly db: PrismaService) {}
  async pause(id: string, versionId: string, when: Date, state: WaitSnapshot) {
    const raw = JSON.stringify(state);
    if (Buffer.byteLength(raw) > 10 * 1024 * 1024)
      throw new Error('Trạng thái chờ vượt giới hạn 10 MiB.');
    const token = randomUUID();
    const result = await this.db.execution.updateMany({
      where: { id, status: 'RUNNING', workflowVersionId: versionId },
      data: {
        status: 'WAITING',
        wakeAt: when,
        waitToken: token,
        waitState: EncryptionUtil.encrypt(raw, key()),
        resumeLease: null,
      },
    });
    if (!result.count)
      throw new Error('Lượt chạy không thể chuyển sang trạng thái chờ.');
    return job(id, versionId, token, when);
  }
  async due() {
    const now = new Date();
    await this.db.execution.updateMany({
      where: { status: 'RUNNING', resumeLease: { lt: now } },
      data: {
        ...CLEAR_WAIT_CHECKPOINT,
        status: 'FAILED',
        finishedAt: now,
        errorCode: 'EXECUTION_WORKER_INTERRUPTED',
      },
    });
    const rows = await this.db.execution.findMany({
      where: {
        status: 'WAITING',
        wakeAt: { lte: now },
        waitToken: { not: null },
      },
      orderBy: { wakeAt: 'asc' },
      take: 100,
      select: {
        id: true,
        workflowVersionId: true,
        waitToken: true,
        wakeAt: true,
      },
    });
    return rows.flatMap((row) =>
      row.waitToken && row.wakeAt
        ? [job(row.id, row.workflowVersionId, row.waitToken, row.wakeAt)]
        : [],
    );
  }
  async claim(id: string, token: string): Promise<ResumeClaim | null> {
    return this.db.$transaction(async (tx) => {
      const now = new Date();
      const where = {
        id,
        waitToken: token,
        status: 'WAITING' as const,
        wakeAt: { lte: now },
      };
      const { count } = await tx.execution.updateMany({
        where,
        data: {
          status: 'RUNNING',
          wakeAt: null,
          resumeLease: new Date(now.getTime() + WAIT_LEASE_MS),
        },
      });
      if (!count) return null;
      const row = await tx.execution.findUniqueOrThrow({
        where: { id },
        select: {
          workflowVersionId: true,
          startedAt: true,
          waitState: true,
          workflow: { select: { owner: { select: { isActive: true } } } },
        },
      });
      if (!row.workflow.owner.isActive) {
        await tx.execution.update({
          where: { id },
          data: {
            ...CLEAR_WAIT_CHECKPOINT,
            status: 'CANCELLED',
            finishedAt: now,
            cancellationReason: 'OWNER_SUSPENDED',
          },
        });
        return null;
      }
      try {
        if (!row.startedAt || !row.waitState)
          throw new Error('Thiếu trạng thái chờ.');
        const snapshot = JSON.parse(
          EncryptionUtil.decrypt(row.waitState, key()),
        ) as WaitSnapshot;
        return {
          snapshot,
          versionId: row.workflowVersionId,
          startedAt: row.startedAt,
        };
      } catch {
        await tx.execution.update({
          where: { id },
          data: {
            ...CLEAR_WAIT_CHECKPOINT,
            status: 'FAILED',
            finishedAt: now,
            errorCode: 'WAIT_CHECKPOINT_INVALID',
          },
        });
        return null;
      }
    });
  }
  async heartbeat(id: string, token: string) {
    const { count } = await this.db.execution.updateMany({
      where: {
        id,
        waitToken: token,
        status: 'RUNNING',
        resumeLease: { gt: new Date() },
      },
      data: { resumeLease: new Date(Date.now() + WAIT_LEASE_MS) },
    });
    if (!count) throw new Error('Lượt chạy đã hết quyền tiếp tục.');
  }
  async failClaim(id: string, token: string) {
    await this.db.execution.updateMany({
      where: { id, waitToken: token, status: 'RUNNING' },
      data: {
        ...CLEAR_WAIT_CHECKPOINT,
        status: 'FAILED',
        finishedAt: new Date(),
        errorCode: 'EXECUTION_WORKER_INTERRUPTED',
      },
    });
  }
  async cancel(id: string, ownerId: string) {
    const result = await this.db.execution.updateMany({
      where: { id, status: 'WAITING', workflow: { ownerId } },
      data: {
        ...CLEAR_WAIT_CHECKPOINT,
        status: 'CANCELLED',
        finishedAt: new Date(),
        cancellationReason: 'USER_CANCELLED',
      },
    });
    return result.count === 1;
  }
}
