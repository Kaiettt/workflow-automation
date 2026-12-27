import { Injectable } from '@nestjs/common';
import { PrismaService } from '@app/database';
import { SubscriptionPlanAdminPort } from '@app/admin/application/commands/update-subscription-plan.command';
import type {
  AdminBillingPlan,
  UpdateSubscriptionPlanParams,
} from '@app/admin/application/types/admin-billing.types';
import {
  AdminInvalidMutationError,
  AdminStaleRevisionError,
  AdminSubscriptionPlanNotFoundError,
} from '@app/admin/application/errors/admin.errors';

type PlanChanges = Partial<
  Pick<AdminBillingPlan, 'priceVnd' | 'monthlyQuota' | 'isActive'>
>;

@Injectable()
export class PrismaSubscriptionPlanAdminRepository extends SubscriptionPlanAdminPort {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async updatePlan(
    params: UpdateSubscriptionPlanParams,
  ): Promise<AdminBillingPlan> {
    const { planId, expectedRevision, adminId } = params;
    const reason = validateReason(params.reason);
    const changes = requestedPlanChanges(params);
    const where = { id: planId };

    return this.prisma.$transaction(async (tx) => {
      const current = await tx.subscriptionPlan.findUnique({ where });
      if (!current) throw new AdminSubscriptionPlanNotFoundError();
      if (current.revision !== expectedRevision) throw staleRevision();
      if (!hasPlanChanges(current, changes)) return current;

      const updatedRows = await tx.subscriptionPlan.updateMany({
        where: { ...where, revision: expectedRevision },
        data: { ...changes, revision: { increment: 1 } },
      });
      if (updatedRows.count !== 1) throw staleRevision();

      const updated = await tx.subscriptionPlan.findUniqueOrThrow({ where });
      await tx.adminAuditEvent.create({
        data: {
          actorType: 'ADMIN',
          actorId: adminId,
          targetType: 'SUBSCRIPTION_PLAN',
          targetId: planId,
          action: 'SUBSCRIPTION_PLAN_CHANGED',
          reason,
          before: planAuditSnapshot(current),
          after: planAuditSnapshot(updated),
        },
      });
      return updated;
    });
  }
}

function validateReason(value: string): string {
  const reason = value.trim();
  if (reason.length < 5 || reason.length > 500) {
    throw new AdminInvalidMutationError('Reason must contain 5-500 characters');
  }
  return reason;
}

function requestedPlanChanges({
  priceVnd,
  monthlyQuota,
  isActive,
}: UpdateSubscriptionPlanParams): PlanChanges {
  const changes: PlanChanges = {};
  if (priceVnd !== undefined) changes.priceVnd = priceVnd;
  if (monthlyQuota !== undefined) changes.monthlyQuota = monthlyQuota;
  if (isActive !== undefined) changes.isActive = isActive;

  if (Object.keys(changes).length === 0) {
    throw new AdminInvalidMutationError(
      'Provide at least one plan field to update',
    );
  }
  return changes;
}

function hasPlanChanges(current: AdminBillingPlan, changes: PlanChanges) {
  return (
    (changes.priceVnd !== undefined && changes.priceVnd !== current.priceVnd) ||
    (changes.monthlyQuota !== undefined &&
      changes.monthlyQuota !== current.monthlyQuota) ||
    (changes.isActive !== undefined && changes.isActive !== current.isActive)
  );
}

function planAuditSnapshot({
  priceVnd,
  monthlyQuota,
  isActive,
  revision,
}: AdminBillingPlan) {
  return { priceVnd, monthlyQuota, isActive, revision };
}

function staleRevision(): AdminStaleRevisionError {
  return new AdminStaleRevisionError();
}
