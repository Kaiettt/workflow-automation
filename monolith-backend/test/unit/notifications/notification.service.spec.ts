import { NotificationHub } from '@app/notifications/infrastructure/events/notification.hub';
import { NotificationRepository } from '@app/notifications/domain/repositories/notification.repository';
import { NotificationService } from '@app/notifications/application/services/notification.service';
import { NotificationType } from '@app/notifications/domain/notification.types';

describe('NotificationService', () => {
  it('publishes only newly persisted notifications to the owning user', async () => {
    const notification = {
      id: 'notification-1',
      type: NotificationType.WORKFLOW_SUCCEEDED,
      title: 'Workflow completed',
      body: 'Done',
      targetId: 'workflow-1',
      readAt: null,
      createdAt: new Date(),
    };
    const repository = {
      create: jest.fn().mockResolvedValue({ notification, created: true }),
      listInitial: jest.fn(),
      listOlderRead: jest.fn(),
      markRead: jest.fn(),
      markAllRead: jest.fn(),
    } as unknown as NotificationRepository;
    const hub = new NotificationHub();
    const listener = jest.fn();
    const unsubscribe = hub.subscribe('user-1', listener);
    const service = new NotificationService(repository, hub);
    const input = {
      userId: 'user-1',
      idempotencyKey: 'execution:run-1:terminal',
      type: NotificationType.WORKFLOW_SUCCEEDED,
      title: 'Workflow completed',
      body: 'Done',
      targetId: 'workflow-1',
    };

    await service.create(input);
    expect(listener).toHaveBeenCalledWith({
      event: 'notification.created',
      notification,
    });

    listener.mockClear();
    repository.create = jest
      .fn()
      .mockResolvedValue({ notification, created: false });
    await service.create(input);
    expect(listener).not.toHaveBeenCalled();

    unsubscribe();
  });

  it('publishes read changes only to that user and preserves the repository result', async () => {
    const readAt = new Date('2026-12-19T00:00:00Z');
    const notification = {
      id: 'notification-1',
      type: NotificationType.PAYMENT_SUCCEEDED,
      title: 'Payment successful',
      body: 'Done',
      targetId: null,
      readAt,
      createdAt: new Date(),
    };
    const repository = {
      create: jest.fn(),
      listInitial: jest.fn(),
      listOlderRead: jest.fn(),
      markRead: jest.fn().mockResolvedValue(notification),
      markAllRead: jest.fn().mockResolvedValue(2),
    } as unknown as NotificationRepository;
    const hub = new NotificationHub();
    const userListener = jest.fn();
    const otherListener = jest.fn();
    hub.subscribe('user-1', userListener);
    hub.subscribe('user-2', otherListener);
    const service = new NotificationService(repository, hub);

    await expect(service.markRead('user-1', notification.id)).resolves.toEqual(
      notification,
    );
    expect(userListener).toHaveBeenCalledWith({
      event: 'notification.read',
      notificationId: notification.id,
      readAt: readAt.toISOString(),
    });
    expect(otherListener).not.toHaveBeenCalled();

    await service.markAllRead('user-1');
    expect(repository.markAllRead).toHaveBeenCalledWith('user-1');
    expect(userListener).toHaveBeenLastCalledWith(
      expect.objectContaining({ event: 'notification.all-read' }),
    );
  });
});
