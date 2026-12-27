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
import { AdminExecutionFilterDto } from '@app/admin/presentation/http/dtos/admin.dto';
import { adminListRange } from '@app/admin/presentation/http/validation/admin-read-validation';
import { AdminExceptionFilter } from '@app/admin/presentation/http/filters/admin-exception.filter';
import {
  AdminReadQuery,
  AdminReadRequest,
} from '@app/admin/application/queries/admin-read.query';
import type {
  AdminExecutionDetail,
  AdminExecutionPage,
} from '@app/admin/application/types/admin-execution.types';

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
export class AdminExecutionsController {
  constructor(private readonly queries: QueryBus) {}

  @Get('executions')
  async executions(@Query() query: AdminExecutionFilterDto) {
    return this.read<AdminExecutionPage>({
      kind: 'executions',
      filter: { ...query, ...adminListRange(query) },
    });
  }

  @Get('executions/:id')
  async execution(@Param('id', ParseUUIDPipe) id: string) {
    const { data } = await this.read<AdminExecutionDetail | null>({
      kind: 'execution',
      id,
    });
    if (!data) throw new NotFoundException('Execution not found');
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
