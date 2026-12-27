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
import { ChangeConnectorPolicyCommand } from '@app/connector/application/commands/change-connector-policy.command';
import { AdminExceptionFilter } from '@app/admin/presentation/http/filters/admin-exception.filter';
import {
  AdminBodyFields,
  AdminMutationFieldsGuard,
} from '@app/admin/presentation/http/guards/admin-mutation-fields.guard';
import {
  ChangeConnectorPolicyDto,
  ConnectorsDto,
} from '@app/admin/presentation/http/dtos/admin.dto';
import { parseOptionalBoolean } from '@app/admin/presentation/http/validation/admin-read-validation';
import {
  AdminReadQuery,
  AdminReadRequest,
} from '@app/admin/application/queries/admin-read.query';
import type {
  AdminConnectorDetail,
  AdminConnectorPage,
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
export class AdminConnectorsController {
  constructor(
    private readonly queries: QueryBus,
    private readonly commands: CommandBus,
  ) {}

  @Get('connectors')
  async connectors(@Query() query: ConnectorsDto) {
    return this.read<AdminConnectorPage>({
      kind: 'connectors',
      filter: {
        ...query,
        isActive: parseOptionalBoolean(query.isActive),
        allowNewCredentials: parseOptionalBoolean(query.allowNewCredentials),
      },
    });
  }

  @Get('connectors/:id')
  async connector(@Param('id', ParseUUIDPipe) id: string) {
    return this.read<AdminConnectorDetail>({ kind: 'connector', id });
  }

  @AdminBodyFields('allowNewCredentials')
  @Patch('connectors/:id/credential-policy')
  async credentialPolicy(
    @Param('id', ParseUUIDPipe) targetId: string,
    @Body() change: ChangeConnectorPolicyDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.mutate(
      new ChangeConnectorPolicyCommand({
        connectorId: targetId,
        allowNewCredentials: change.allowNewCredentials,
        reason: change.reason,
        expectedRevision: change.expectedRevision,
        adminId: user.id,
      }),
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

  private async mutate(command: ChangeConnectorPolicyCommand) {
    return {
      success: true,
      data: await this.commands.execute<ChangeConnectorPolicyCommand, unknown>(
        command,
      ),
    };
  }
}
