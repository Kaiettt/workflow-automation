import {
  BadRequestException,
  NotFoundException,
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  UseGuards,
  UseFilters,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { CommandBus, type ICommand, QueryBus } from '@nestjs/cqrs';
import {
  ChangeNodeTypeStatusCommand,
  NodeTypePolicyExceptionFilter,
} from '@app/node-library';
import { JwtAuthGuard } from '@app/auth/infrastructure/guards/jwt-auth.guard';
import { RolesGuard } from '@app/auth/infrastructure/guards/roles.guard';
import { Roles } from '@app/auth/infrastructure/decorators/roles.decorator';
import { ADMIN_ROLE } from '@app/auth/application/account-permissions';
import {
  CurrentUser,
  AuthenticatedUser,
} from '@app/auth/infrastructure/decorators/current-user.decorator';
import { ManageAccountCommand } from '@app/auth/application/commands/manage-account.command';
import { ChangeConnectorPolicyCommand } from '@app/connector/application/commands/change-connector-policy.command';
import {
  AdminBodyFields,
  AdminMutationFieldsGuard,
} from './admin-mutation-fields.guard';
import {
  AdminReadQuery,
  type AdminReadRequest,
} from '../application/admin-read.query';
import { UpdateSubscriptionPlanCommand } from '../application/update-subscription-plan.command';
import type {
  AdminAuditPage,
  AdminAuditDetail,
} from '../application/admin-audit.types';
import { adminListRange, dashboardFilter } from './admin-read-validation';
import type {
  AdminExecutionPage,
  AdminExecutionDetail,
} from '../application/admin-execution.types';
import { AdminExceptionFilter } from './admin-exception.filter';
import {
  ActiveDto,
  AdminAuditFilterDto,
  AdminExecutionFilterDto,
  NodeTypesDto,
  NodeTypeKeyDto,
  ChangeNodeTypeStatusDto,
  ChangeConnectorPolicyDto,
  ConnectorsDto,
  DashboardDto,
  PageDto,
  RoleDto,
  UsersDto,
  AdminBillingSubscriptionsDto,
  AdminBillingPaymentsDto,
  AdminBillingRevenueDto,
  UpdateBillingPlanDto,
} from './admin.dto';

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
export class AdminController {
  constructor(
    private readonly queries: QueryBus,
    private readonly commands: CommandBus,
  ) {}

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

  @Get('node-types')
  async nodeTypes(@Query() query: NodeTypesDto) {
    return this.read({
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
    return this.read({ kind: 'nodeType', key: params.key });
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

  @Get('users')
  async users(@Query() query: UsersDto) {
    return this.read({
      kind: 'users',
      filter: { ...query, isActive: parseOptionalBoolean(query.isActive) },
    });
  }

  @Get('users/:id')
  async user(@Param('id', ParseUUIDPipe) id: string) {
    return this.read({ kind: 'user', id });
  }

  @Get('users/:id/workflows')
  async workflows(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() filter: PageDto,
  ) {
    return this.read({ kind: 'workflows', id, filter });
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

  @Get('dashboard')
  async dashboard(@Query() query: DashboardDto) {
    return this.read({ kind: 'dashboard', filter: dashboardFilter(query) });
  }

  @Get('connectors')
  async connectors(@Query() query: ConnectorsDto) {
    return this.read({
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
    return this.read({ kind: 'connector', id });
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

  @Get('billing/plans')
  async billingPlans() {
    return this.read({ kind: 'billingPlans' });
  }

  @AdminBodyFields('priceVnd', 'monthlyQuota', 'isActive')
  @Patch('billing/plans/:id')
  async updateBillingPlan(
    @Param('id', ParseUUIDPipe) planId: string,
    @Body() change: UpdateBillingPlanDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    if (
      change.priceVnd === undefined &&
      change.monthlyQuota === undefined &&
      change.isActive === undefined
    ) {
      throw new BadRequestException('Provide at least one plan field');
    }
    return this.mutate(
      new UpdateSubscriptionPlanCommand({
        ...change,
        planId,
        adminId: user.id,
      }),
    );
  }

  @Get('billing/subscriptions')
  async billingSubscriptions(@Query() query: AdminBillingSubscriptionsDto) {
    return this.read({
      kind: 'billingSubscriptions',
      filter: { ...query, q: query.q?.trim() || undefined },
    });
  }

  @Get('billing/payments')
  async billingPayments(@Query() query: AdminBillingPaymentsDto) {
    const from = query.from ? new Date(query.from) : undefined;
    const to = query.to ? new Date(query.to) : undefined;
    validateBillingRange(from, to, false);
    return this.read({
      kind: 'billingPayments',
      filter: { ...query, from, to },
    });
  }

  @Get('billing/revenue')
  async billingRevenue(@Query() query: AdminBillingRevenueDto) {
    const from = new Date(query.from);
    const to = new Date(query.to);
    validateBillingRange(from, to, true);
    return this.read({ kind: 'billingRevenue', filter: { from, to } });
  }

  private async read<TResult = unknown>(request: AdminReadRequest) {
    return {
      success: true,
      data: await this.queries.execute<AdminReadQuery, TResult>(
        new AdminReadQuery(request),
      ),
    };
  }

  private async mutate(command: ICommand) {
    return {
      success: true,
      data: await this.commands.execute<ICommand, unknown>(command),
    };
  }
}

function parseOptionalBoolean(value: string | undefined): boolean | undefined {
  return value === undefined ? undefined : value === 'true';
}

function validateBillingRange(
  from: Date | undefined,
  to: Date | undefined,
  required: boolean,
): void {
  if ((!from || !to) && required)
    throw new BadRequestException('Both date bounds are required');
  if (
    from &&
    to &&
    (from >= to || to.getTime() - from.getTime() > 366 * 86400000)
  ) {
    throw new BadRequestException(
      'Select a valid date range of up to 366 days',
    );
  }
}
