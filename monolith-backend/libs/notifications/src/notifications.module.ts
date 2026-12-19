import { Module } from '@nestjs/common';
import { AuthModule } from '@app/auth/auth.module';
import { NotificationController } from './presentation/http/notification.controller';
import { NotificationStreamService } from './presentation/http/notification-stream.service';
import { NotificationCoreModule } from './notification-core.module';

@Module({
  imports: [AuthModule, NotificationCoreModule],
  controllers: [NotificationController],
  providers: [NotificationStreamService],
})
export class NotificationsModule {}
