import {
  BadRequestException,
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
import { AdminExceptionFilter } from '@app/admin/presentation/http/filters/admin-exception.filter';
import {
  AdminBodyFields,
  AdminMutationFieldsGuard,
} from '@app/admin/presentation/http/guards/admin-mutation-fields.guard';
import {
  AdminBillingPaymentsDto,
  AdminBillingRevenueDto,
  AdminBillingSubscriptionsDto,
  UpdateBillingPlanDto,
} from '@app/admin/presentation/http/dtos/admin.dto';
import { validateBillingRange } from '@app/admin/presentation/http/validation/admin-read-validation';
import { UpdateSubscriptionPlanCommand } from '@app/admin/application/commands/update-subscription-plan.command';
import {
  AdminReadQuery,
  AdminReadRequest,
} from '@app/admin/application/queries/admin-read.query';
import type {
  AdminBillingPlan,
  AdminBillingPage,
  AdminBillingPayment,
  AdminBillingRevenue,
  AdminBillingSubscription,
} from '@app/admin/application/types/admin-billing.types';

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
export class AdminBillingController {
  constructor(
    private readonly queries: QueryBus,
    private readonly commands: CommandBus,
  ) {}

  @Get('billing/plans')
  async billingPlans() {
    return this.read<AdminBillingPlan[]>({ kind: 'billingPlans' });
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
    return this.read<AdminBillingPage<AdminBillingSubscription>>({
      kind: 'billingSubscriptions',
      filter: { ...query, q: query.q?.trim() || undefined },
    });
  }

  @Get('billing/payments')
  async billingPayments(@Query() query: AdminBillingPaymentsDto) {
    const from = query.from ? new Date(query.from) : undefined;
    const to = query.to ? new Date(query.to) : undefined;
    validateBillingRange(from, to, false);
    return this.read<AdminBillingPage<AdminBillingPayment>>({
      kind: 'billingPayments',
      filter: { ...query, from, to },
    });
  }

  @Get('billing/revenue')
  async billingRevenue(@Query() query: AdminBillingRevenueDto) {
    const from = new Date(query.from);
    const to = new Date(query.to);
    validateBillingRange(from, to, true);
    return this.read<AdminBillingRevenue[]>({
      kind: 'billingRevenue',
      filter: { from, to },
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

  private async mutate(command: UpdateSubscriptionPlanCommand) {
    return {
      success: true,
      data: await this.commands.execute<UpdateSubscriptionPlanCommand, unknown>(
        command,
      ),
    };
  }
}
