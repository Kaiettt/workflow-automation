import { PrismaService } from '@app/database';
import { PrismaNotificationRepository } from '@app/notifications/infrastructure/persistence/prisma-notification.repository';
import { NotificationType } from '@app/notifications/domain/notification.types';

describe('PrismaNotificationRepository', () => {
  it('returns every unread notification and at most 20 newest read notifications', async () => {
    const unread = [{ id: 'unread-1', readAt: null }];
    const read = Array.from({ length: 21 }, (_, index) => ({
      id: `read-${index}`,
      readAt: new Date(),
      createdAt: new Date(2026, 11, 19, 0, 0, 21 - index),
    }));
    const findMany = jest
      .fn()
      .mockResolvedValueOnce(unread)
      .mockResolvedValueOnce(read);
    const prisma = {
      notification: { findMany, count: jest.fn().mockResolvedValue(1) },
    } as unknown as PrismaService;
    const result = await new PrismaNotificationRepository(prisma).listInitial(
      'user-1',
    );

    expect(result.unread).toEqual(unread);
    expect(result.read).toHaveLength(20);
    expect(result.nextReadCursor).toBe('read-19');
    expect(result.unreadCount).toBe(1);
    expect(findMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ take: 21 }),
    );
  });

  it('uses a user-scoped idempotency constraint when persisting an event', async () => {
    const notification = {
      id: 'notification-1',
      type: NotificationType.WORKFLOW_FAILED,
      title: 'Workflow failed',
      body: 'Review it',
      targetId: 'workflow-1',
      readAt: null,
      createdAt: new Date(),
    };
    const prisma = {
      notification: { create: jest.fn().mockResolvedValue(notification) },
    } as unknown as PrismaService;
    const result = await new PrismaNotificationRepository(prisma).create({
      userId: 'user-1',
      idempotencyKey: 'execution:run-1:terminal',
      type: NotificationType.WORKFLOW_FAILED,
      title: 'Workflow failed',
      body: 'Review it',
      targetId: 'workflow-1',
    });

    expect(result).toEqual({ notification, created: true });
    expect(prisma.notification.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: 'user-1',
          idempotencyKey: 'execution:run-1:terminal',
        }),
      }),
    );
  });

  it('loads older read notifications from a user-scoped cursor in pages of 20', async () => {
    const cursorRow = {
      id: 'read-20',
      createdAt: new Date('2026-12-19T00:00:00Z'),
    };
    const items = Array.from({ length: 20 }, (_, index) => ({
      id: `older-${index}`,
      readAt: new Date(),
      createdAt: new Date(cursorRow.createdAt.getTime() - (index + 1) * 1000),
    }));
    const findFirst = jest.fn().mockResolvedValue(cursorRow);
    const findMany = jest.fn().mockResolvedValue(items);
    const prisma = {
      notification: { findFirst, findMany },
    } as unknown as PrismaService;
    const result = await new PrismaNotificationRepository(prisma).listOlderRead(
      'user-1',
      cursorRow.id,
    );

    expect(result.items).toEqual(items);
    expect(result.nextCursor).toBeNull();
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: cursorRow.id, userId: 'user-1', readAt: { not: null } },
      }),
    );
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 21 }),
    );
  });
});
