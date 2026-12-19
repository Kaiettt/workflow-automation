import { Test } from '@nestjs/testing';
import { SessionAccessPort } from '@app/auth/application/session-access.port';
import { NotificationCoreModule } from '@app/notifications/notification-core.module';
import { NotificationStreamService } from '@app/notifications/presentation/http/notification-stream.service';

describe('NotificationStreamService module dependencies', () => {
  it('resolves its publisher from NotificationCoreModule', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [NotificationCoreModule],
      providers: [
        NotificationStreamService,
        { provide: SessionAccessPort, useValue: { isCurrent: jest.fn() } },
      ],
    }).compile();

    expect(moduleRef.get(NotificationStreamService)).toBeInstanceOf(
      NotificationStreamService,
    );

    await moduleRef.close();
  });
});
