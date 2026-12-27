import {
  Controller,
  Get,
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
import { DashboardDto } from '@app/admin/presentation/http/dtos/admin.dto';
import { dashboardFilter } from '@app/admin/presentation/http/validation/admin-read-validation';
import { AdminExceptionFilter } from '@app/admin/presentation/http/filters/admin-exception.filter';
import {
  AdminReadQuery,
  AdminReadRequest,
} from '@app/admin/application/queries/admin-read.query';
import type { AdminDashboard } from '@app/admin/application/ports/admin-read.port';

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
export class AdminDashboardController {
  constructor(private readonly queries: QueryBus) {}

  @Get('dashboard')
  async dashboard(@Query() query: DashboardDto) {
    return this.read<AdminDashboard>({
      kind: 'dashboard',
      filter: dashboardFilter(query),
    });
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
