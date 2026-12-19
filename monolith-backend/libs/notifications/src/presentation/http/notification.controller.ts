import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  Sse,
  UseGuards,
} from '@nestjs/common';
import { IsUUID } from 'class-validator';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  AuthenticatedUser,
  CurrentUser,
} from '@app/auth/infrastructure/decorators/current-user.decorator';
import { JwtAuthGuard } from '@app/auth/infrastructure/guards/jwt-auth.guard';
import { Observable } from 'rxjs';
import { MessageEvent } from '@nestjs/common';
import { NotificationService } from '../../application/services/notification.service';
import { NotificationStreamService } from './notification-stream.service';

class ReadCursorDto {
  @IsUUID()
  cursor!: string;
}

@ApiTags('notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api/notifications')
export class NotificationController {
  constructor(
    private readonly notifications: NotificationService,
    private readonly stream: NotificationStreamService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'List unread notifications and the newest read notifications',
  })
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.notifications.listInitial(user.id);
  }

  @Get('read-history')
  listReadHistory(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ReadCursorDto,
  ) {
    return this.notifications.listOlderRead(user.id, query.cursor);
  }

  @Patch(':id/read')
  markRead(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.notifications.markRead(user.id, id);
  }

  @Patch('read-all')
  markAllRead(@CurrentUser() user: AuthenticatedUser) {
    return this.notifications.markAllRead(user.id);
  }

  @Sse('events')
  @ApiOperation({ summary: 'Subscribe to notification updates via SSE' })
  events(@CurrentUser() user: AuthenticatedUser): Observable<MessageEvent> {
    return this.stream.createStream(user.id, user.sessionVersion);
  }
}
