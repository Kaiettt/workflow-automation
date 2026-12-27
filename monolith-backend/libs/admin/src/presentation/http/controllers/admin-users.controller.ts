import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  UseFilters,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { JwtAuthGuard } from '@app/auth/infrastructure/guards/jwt-auth.guard';
import { RolesGuard } from '@app/auth/infrastructure/guards/roles.guard';
import { Roles } from '@app/auth/infrastructure/decorators/roles.decorator';
import { ADMIN_ROLE } from '@app/auth/application/account-permissions';
import {
  CurrentUser,
  AuthenticatedUser,
} from '@app/auth/infrastructure/decorators/current-user.decorator';
import { ManageAccountCommand } from '@app/auth/application/commands/manage-account.command';
import { AdminExceptionFilter } from '@app/admin/presentation/http/filters/admin-exception.filter';
import {
  AdminBodyFields,
  AdminMutationFieldsGuard,
} from '@app/admin/presentation/http/guards/admin-mutation-fields.guard';
import {
  ActiveDto,
  PageDto,
  RoleDto,
  UsersDto,
} from '@app/admin/presentation/http/dtos/admin.dto';
import { parseOptionalBoolean } from '@app/admin/presentation/http/validation/admin-read-validation';
import {
  AdminReadQuery,
  AdminReadRequest,
} from '@app/admin/application/queries/admin-read.query';
import type {
  AdminUserDetail,
  AdminUserPage,
  AdminUserWorkflowPage,
} from '@app/admin/application/ports/admin-read.port';

@Controller('api/admin')
@UseFilters(AdminExceptionFilter)
@UseGuards(JwtAuthGuard, RolesGuard, AdminMutationFieldsGuard)
@Roles(ADMIN_ROLE)
@UsePipes(
  new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  }),
)
export class AdminUsersController {
  constructor(
    private readonly queries: QueryBus,
    private readonly commands: CommandBus,
  ) {}

  @Get('users')
  async users(@Query() query: UsersDto) {
    return this.read<AdminUserPage>({
      kind: 'users',
      filter: { ...query, isActive: parseOptionalBoolean(query.isActive) },
    });
  }

  @Get('users/:id')
  async user(@Param('id', ParseUUIDPipe) id: string) {
    return this.read<AdminUserDetail>({ kind: 'user', id });
  }

  @Get('users/:id/workflows')
  async workflows(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() filter: PageDto,
  ) {
    return this.read<AdminUserWorkflowPage>({
      kind: 'workflows',
      id,
      filter,
    });
  }

  @AdminBodyFields('isActive')
  @Patch('users/:id/active')
  async active(
    @Param('id', ParseUUIDPipe) targetId: string,
    @Body() change: ActiveDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.mutate(
      new ManageAccountCommand({ ...change, targetId, actorId: user.id }),
    );
  }

  @AdminBodyFields('role')
  @Patch('users/:id/role')
  async role(
    @Param('id', ParseUUIDPipe) targetId: string,
    @Body() change: RoleDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.mutate(
      new ManageAccountCommand({ ...change, targetId, actorId: user.id }),
    );
  }

  private async read<TResult>(request: AdminReadRequest) {
    return {
      success: true,
      data: await this.queries.execute<AdminReadQuery, TResult>(
        new AdminReadQuery(request),
      ),
    };
  }

  private async mutate(command: ManageAccountCommand) {
    return {
      success: true,
      data: await this.commands.execute<ManageAccountCommand, unknown>(command),
    };
  }
}
