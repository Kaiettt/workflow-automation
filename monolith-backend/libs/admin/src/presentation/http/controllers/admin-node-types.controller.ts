import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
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
import {
  ChangeNodeTypeStatusCommand,
  NodeTypePolicyExceptionFilter,
} from '@app/node-library';
import {
  AdminMutationFieldsGuard,
  AdminBodyFields,
} from '@app/admin/presentation/http/guards/admin-mutation-fields.guard';
import { AdminExceptionFilter } from '@app/admin/presentation/http/filters/admin-exception.filter';
import {
  ChangeNodeTypeStatusDto,
  NodeTypeKeyDto,
  NodeTypesDto,
} from '@app/admin/presentation/http/dtos/admin.dto';
import { parseOptionalBoolean } from '@app/admin/presentation/http/validation/admin-read-validation';
import {
  AdminReadQuery,
  AdminReadRequest,
} from '@app/admin/application/queries/admin-read.query';
import type {
  NodeTypeAdminDetail,
  NodeTypeAdminPage,
} from '@app/admin/application/types/node-type-admin.types';

@Controller('api/admin')
@UseFilters(NodeTypePolicyExceptionFilter, AdminExceptionFilter)
@UseGuards(JwtAuthGuard, RolesGuard, AdminMutationFieldsGuard)
@Roles(ADMIN_ROLE)
@UsePipes(
  new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  }),
)
export class AdminNodeTypesController {
  constructor(
    private readonly queries: QueryBus,
    private readonly commands: CommandBus,
  ) {}

  @Get('node-types')
  async nodeTypes(@Query() query: NodeTypesDto) {
    return this.read<NodeTypeAdminPage>({
      kind: 'nodeTypes',
      filter: {
        ...query,
        isCatalogVisible: parseOptionalBoolean(query.isCatalogVisible),
        isExecutionAllowed: parseOptionalBoolean(query.isExecutionAllowed),
      },
    });
  }

  @Get('node-types/:key')
  async nodeType(@Param() params: NodeTypeKeyDto) {
    return this.read<NodeTypeAdminDetail>({
      kind: 'nodeType',
      key: params.key,
    });
  }

  @AdminBodyFields('isCatalogVisible', 'isExecutionAllowed')
  @Patch('node-types/:key/status')
  async nodeTypeStatus(
    @Param() params: NodeTypeKeyDto,
    @Body() change: ChangeNodeTypeStatusDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    if (
      change.isCatalogVisible === undefined &&
      change.isExecutionAllowed === undefined
    )
      throw new BadRequestException('Provide at least one policy flag');
    return this.mutate(
      new ChangeNodeTypeStatusCommand({
        ...change,
        nodeTypeKey: params.key,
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

  private async mutate(command: ChangeNodeTypeStatusCommand) {
    return {
      success: true,
      data: await this.commands.execute<ChangeNodeTypeStatusCommand, unknown>(
        command,
      ),
    };
  }
}
