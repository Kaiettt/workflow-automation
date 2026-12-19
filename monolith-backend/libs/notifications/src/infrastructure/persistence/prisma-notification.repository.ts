import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@app/database';
import { NotificationRepository } from '../../domain/repositories/notification.repository';
import {
  NotificationInput,
  NotificationPage,
  NotificationRecord,
} from '../../domain/notification.types';

const READ_PAGE_SIZE = 20;

@Injectable()
export class PrismaNotificationRepository implements NotificationRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    input: NotificationInput,
  ): Promise<{ notification: NotificationRecord; created: boolean }> {
    try {
      const notification = await this.prisma.notification.create({
        data: {
          userId: input.userId,
          idempotencyKey: input.idempotencyKey,
          type: input.type,
          title: input.title,
          body: input.body,
          targetId: input.targetId,
        },
        select: {
          id: true,
          type: true,
          title: true,
          body: true,
          targetId: true,
          readAt: true,
          createdAt: true,
        },
      });
      return { notification, created: true };
    } catch (error) {
      if (
        !(error instanceof Prisma.PrismaClientKnownRequestError) ||
        error.code !== 'P2002'
      )
        throw error;
      const notification = await this.prisma.notification.findUniqueOrThrow({
        where: {
          userId_idempotencyKey: {
            userId: input.userId,
            idempotencyKey: input.idempotencyKey,
          },
        },
        select: {
          id: true,
          type: true,
          title: true,
          body: true,
          targetId: true,
          readAt: true,
          createdAt: true,
        },
      });
      return { notification, created: false };
    }
  }

  async listInitial(userId: string): Promise<NotificationPage> {
    const [unread, unreadCount, read] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId, readAt: null },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: {
          id: true,
          type: true,
          title: true,
          body: true,
          targetId: true,
          readAt: true,
          createdAt: true,
        },
      }),
      this.prisma.notification.count({ where: { userId, readAt: null } }),
      this.prisma.notification.findMany({
        where: { userId, readAt: { not: null } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: READ_PAGE_SIZE + 1,
        select: {
          id: true,
          type: true,
          title: true,
          body: true,
          targetId: true,
          readAt: true,
          createdAt: true,
        },
      }),
    ]);
    const hasMore = read.length > READ_PAGE_SIZE;
    const items = read.slice(0, READ_PAGE_SIZE);
    return {
      unread,
      read: items,
      unreadCount,
      nextReadCursor: hasMore ? (items[items.length - 1]?.id ?? null) : null,
    };
  }

  async listOlderRead(userId: string, cursor: string) {
    const cursorRow = await this.prisma.notification.findFirst({
      where: { id: cursor, userId, readAt: { not: null } },
      select: { id: true, createdAt: true },
    });
    if (!cursorRow) return { items: [], nextCursor: null };
    const rows = await this.prisma.notification.findMany({
      where: {
        userId,
        readAt: { not: null },
        OR: [
          { createdAt: { lt: cursorRow.createdAt } },
          { createdAt: cursorRow.createdAt, id: { lt: cursorRow.id } },
        ],
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: READ_PAGE_SIZE + 1,
      select: {
        id: true,
        type: true,
        title: true,
        body: true,
        targetId: true,
        readAt: true,
        createdAt: true,
      },
    });
    const hasMore = rows.length > READ_PAGE_SIZE;
    const items = rows.slice(0, READ_PAGE_SIZE);
    return {
      items,
      nextCursor: hasMore ? (items[items.length - 1]?.id ?? null) : null,
    };
  }

  async markRead(
    userId: string,
    id: string,
  ): Promise<NotificationRecord | null> {
    const result = await this.prisma.notification.updateMany({
      where: { id, userId, readAt: null },
      data: { readAt: new Date() },
    });
    if (result.count === 0) return null;
    return this.prisma.notification.findFirst({
      where: { id, userId },
      select: {
        id: true,
        type: true,
        title: true,
        body: true,
        targetId: true,
        readAt: true,
        createdAt: true,
      },
    });
  }

  async markAllRead(userId: string): Promise<number> {
    const result = await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
    return result.count;
  }
}
