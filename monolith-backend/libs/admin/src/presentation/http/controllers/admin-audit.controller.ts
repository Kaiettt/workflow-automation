import {
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Query,
  UseFilters,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import { JwtAuthGuard } from '@app/auth/infrastructure/guards/jwt-auth.guard';
import { RolesGuard } from '@app/auth/infrastructure/guards/roles.guard';
import { Roles } from '@app/auth/infrastructure/decorators/roles.decorator';
import { ADMIN_ROLE } from '@app/auth/application/account-permissions';
import { AdminAuditFilterDto } from '@app/admin/presentation/http/dtos/admin.dto';
import { adminListRange } from '@app/admin/presentation/http/validation/admin-read-validation';
import { AdminExceptionFilter } from '@app/admin/presentation/http/filters/admin-exception.filter';
import {
  AdminReadQuery,
  AdminReadRequest,
} from '@app/admin/application/queries/admin-read.query';
import type {
  AdminAuditDetail,
  AdminAuditPage,
} from '@app/admin/application/types/admin-audit.types';

@Controller('api/admin')
@UseFilters(AdminExceptionFilter)
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(ADMIN_ROLE)
@UsePipes(
  new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  }),
)
export class AdminAuditController {
  constructor(private readonly queries: QueryBus) {}

  @Get('audit-events')
  async auditEvents(@Query() query: AdminAuditFilterDto) {
    return this.read<AdminAuditPage>({
      kind: 'auditEvents',
      filter: { ...query, ...adminListRange(query) },
    });
  }

  @Get('audit-events/:id')
  async auditEvent(@Param('id', ParseUUIDPipe) id: string) {
    const { data } = await this.read<AdminAuditDetail | null>({
      kind: 'auditEvent',
      id,
    });
    if (!data) throw new NotFoundException('Audit event not found');
    return { success: true, data };
  }

  private async read<TResult>(request: AdminReadRequest) {
    return {
      success: true,
      data: await this.queries.execute<AdminReadQuery, TResult>(
        new AdminReadQuery(request),
      ),
    };
  }
}
