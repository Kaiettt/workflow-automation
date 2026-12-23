import { Injectable, Logger } from '@nestjs/common';
import { PlanCode, Prisma, SubscriptionStatus } from '@prisma/client';
import { PrismaService } from '@app/database';
import {
  SubscriptionModel,
  SubscriptionUsageModel,
} from '../../domain/entities';
import {
  QuotaReservationResult,
  SubscriptionRepository,
  AppliedPlanTransition,
} from '../../domain/repositories';

@Injectable()
export class PrismaSubscriptionRepository implements SubscriptionRepository {
  private readonly logger = new Logger(PrismaSubscriptionRepository.name);

  constructor(private readonly prisma: PrismaService) {}

  async findByUserId(userId: string): Promise<SubscriptionModel | null> {
    return this.prisma.subscription.findUnique({
      where: { userId },
      include: { plan: true },
    });
  }

  async create(
    data: Omit<SubscriptionModel, 'id' | 'createdAt' | 'updatedAt'>,
    usage: Omit<
      SubscriptionUsageModel,
      'id' | 'subscriptionId' | 'createdAt' | 'updatedAt'
    >,
  ): Promise<SubscriptionModel> {
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.subscription.create({
        data: {
          userId: data.userId,
          planId: data.planId,
          status: data.status,
          currentPeriodStart: data.currentPeriodStart,
          currentPeriodEnd: data.currentPeriodEnd,
          nextPlanId: data.nextPlanId,
          autoRenew: data.autoRenew,
        },
        include: { plan: true },
      });

      await tx.subscriptionUsage.create({
        data: {
          subscriptionId: created.id,
          periodStart: usage.periodStart,
          periodEnd: usage.periodEnd,
          totalQuota: usage.totalQuota,
          usedQuota: usage.usedQuota,
          manualUsage: usage.manualUsage,
          webhookUsage: usage.webhookUsage,
          scheduleUsage: usage.scheduleUsage,
        },
      });

      return created;
    });
  }

  async update(
    id: string,
    data: Partial<
      Omit<
        SubscriptionModel,
        'id' | 'userId' | 'createdAt' | 'updatedAt' | 'plan'
      >
    >,
  ): Promise<SubscriptionModel> {
    return this.prisma.subscription.update({
      where: { id },
      data: {
        planId: data.planId,
        status: data.status,
        currentPeriodStart: data.currentPeriodStart,
        currentPeriodEnd: data.currentPeriodEnd,
        nextPlanId: data.nextPlanId,
        autoRenew: data.autoRenew,
      },
      include: { plan: true },
    });
  }

  async getCurrentUsage(
    subscriptionId: string,
  ): Promise<SubscriptionUsageModel | null> {
    const now = new Date();
    return this.prisma.subscriptionUsage.findFirst({
      where: {
        subscriptionId,
        periodStart: { lte: now },
        periodEnd: { gte: now },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createUsage(
    usage: Omit<SubscriptionUsageModel, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<SubscriptionUsageModel> {
    return this.prisma.subscriptionUsage.create({
      data: usage,
    });
  }

  async incrementUsage(
    usageId: string,
    triggerType: 'MANUAL' | 'WEBHOOK' | 'SCHEDULE',
  ): Promise<SubscriptionUsageModel> {
    return this.prisma.subscriptionUsage.update({
      where: { id: usageId },
      data: this.buildUsageIncrement(triggerType),
    });
  }

  private buildUsageIncrement(
    triggerType: 'MANUAL' | 'WEBHOOK' | 'SCHEDULE',
  ): Record<string, { increment: number }> {
    const increment = { usedQuota: { increment: 1 } };

    if (triggerType === 'MANUAL') {
      return { ...increment, manualUsage: { increment: 1 } };
    }
    if (triggerType === 'WEBHOOK') {
      return { ...increment, webhookUsage: { increment: 1 } };
    }
    return { ...increment, scheduleUsage: { increment: 1 } };
  }

  async reserveQuota(
    userId: string,
    triggerType: 'MANUAL' | 'WEBHOOK' | 'SCHEDULE',
  ): Promise<QuotaReservationResult> {
    const subscription = await this.prisma.subscription.findUnique({
      where: { userId },
    });

    if (subscription?.status === SubscriptionStatus.EXPIRED) {
      this.logQuotaDenied('subscription_expired', triggerType, {
        subscriptionFound: true,
        subscriptionStatus: subscription.status,
      });
      return 'SUBSCRIPTION_EXPIRED';
    }
    if (!subscription || subscription.status !== SubscriptionStatus.ACTIVE) {
      this.logQuotaDenied('no_active_subscription', triggerType, {
        subscriptionFound: Boolean(subscription),
        subscriptionStatus: subscription?.status ?? 'MISSING',
      });
      return 'NO_ACTIVE_SUBSCRIPTION';
    }

    const result = await this.reserveUsageInTransaction(
      subscription.id,
      triggerType,
    );

    if (result === 'NO_ACTIVE_PERIOD') {
      this.logQuotaDenied('no_active_period', triggerType, {
        subscriptionFound: true,
        subscriptionStatus: subscription.status,
      });
    } else if (result === 'QUOTA_EXCEEDED') {
      this.logQuotaDenied('quota_exceeded', triggerType, {
        subscriptionStatus: subscription.status,
      });
    }

    return result;
  }

  private logQuotaDenied(
    reason: string,
    triggerType: 'MANUAL' | 'WEBHOOK' | 'SCHEDULE',
    extra: Record<string, string | boolean>,
  ): void {
    this.logger.warn(
      JSON.stringify({
        event: 'subscription.quota.reservation.denied',
        reason,
        ...extra,
        triggerType,
      }),
    );
  }

  private reserveUsageInTransaction(
    subscriptionId: string,
    triggerType: 'MANUAL' | 'WEBHOOK' | 'SCHEDULE',
  ): Promise<'RESERVED' | 'NO_ACTIVE_PERIOD' | 'QUOTA_EXCEEDED'> {
    return this.prisma.$transaction(async (tx) => {
      const now = new Date();
      const usages = await tx.$queryRaw<
        Array<{ id: string; total_quota: number; used_quota: number }>
      >`
        SELECT id, total_quota, used_quota
        FROM subscription_usages
        WHERE subscription_id = ${subscriptionId}::uuid
          AND period_start <= ${now}
          AND period_end >= ${now}
        ORDER BY created_at DESC
        LIMIT 1
        FOR UPDATE
      `;

      if (usages.length === 0) return 'NO_ACTIVE_PERIOD';
      const usage = usages[0];
      if (usage.used_quota >= usage.total_quota) return 'QUOTA_EXCEEDED';

      const usageField =
        triggerType === 'MANUAL'
          ? 'manual_usage'
          : triggerType === 'WEBHOOK'
            ? 'webhook_usage'
            : 'schedule_usage';

      await tx.$executeRaw`
        UPDATE subscription_usages
        SET used_quota = used_quota + 1,
            ${Prisma.raw(usageField)} = ${Prisma.raw(usageField)} + 1,
            updated_at = NOW()
        WHERE id = ${usage.id}::uuid
      `;

      return 'RESERVED';
    });
  }

  async applyPaidPlan(input: {
    userId: string;
    planId: string;
    orderCode: string;
    periodStart: Date;
    periodEnd: Date;
    totalQuota: number;
  }): Promise<{ previousPlanId: string | null; planId: string }> {
    try {
      return await this.prisma.$transaction((tx) =>
        this.applyPaidPlanInTransaction(tx, input),
      );
    } catch (error) {
      return this.resolvePaidPlanConflict(error, input);
    }
  }

  private async applyPaidPlanInTransaction(
    tx: Prisma.TransactionClient,
    input: {
      userId: string;
      planId: string;
      orderCode: string;
      periodStart: Date;
      periodEnd: Date;
      totalQuota: number;
    },
  ): Promise<{ previousPlanId: string | null; planId: string }> {
    const alreadyApplied = await tx.subscriptionPaymentFulfillment.findUnique({
      where: { orderCode: input.orderCode },
    });
    if (alreadyApplied) {
      return {
        previousPlanId: alreadyApplied.previousPlanId,
        planId: alreadyApplied.planId ?? input.planId,
      };
    }

    const subscription = await tx.subscription.findUnique({
      where: { userId: input.userId },
    });
    if (!subscription) {
      throw new Error(`Subscription not found for user ${input.userId}`);
    }

    await this.createPaidPlanFulfillment(tx, subscription.planId, input);
    await this.activatePaidPlan(tx, subscription.id, input);
    await this.createPaidPlanUsage(tx, subscription.id, input);

    return { previousPlanId: subscription.planId, planId: input.planId };
  }

  private createPaidPlanFulfillment(
    tx: Prisma.TransactionClient,
    previousPlanId: string,
    input: { orderCode: string; planId: string },
  ) {
    return tx.subscriptionPaymentFulfillment.create({
      data: {
        orderCode: input.orderCode,
        previousPlanId,
        planId: input.planId,
      },
    });
  }

  private activatePaidPlan(
    tx: Prisma.TransactionClient,
    subscriptionId: string,
    input: { planId: string; periodStart: Date; periodEnd: Date },
  ) {
    return tx.subscription.update({
      where: { id: subscriptionId },
      data: {
        planId: input.planId,
        status: SubscriptionStatus.ACTIVE,
        currentPeriodStart: input.periodStart,
        currentPeriodEnd: input.periodEnd,
        nextPlanId: null,
        autoRenew: true,
      },
    });
  }

  private createPaidPlanUsage(
    tx: Prisma.TransactionClient,
    subscriptionId: string,
    input: { periodStart: Date; periodEnd: Date; totalQuota: number },
  ) {
    return tx.subscriptionUsage.create({
      data: {
        subscriptionId,
        periodStart: input.periodStart,
        periodEnd: input.periodEnd,
        totalQuota: input.totalQuota,
        usedQuota: 0,
        manualUsage: 0,
        webhookUsage: 0,
        scheduleUsage: 0,
      },
    });
  }

  private async resolvePaidPlanConflict(
    error: unknown,
    input: { orderCode: string; planId: string },
  ): Promise<{ previousPlanId: string | null; planId: string }> {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      const fulfillment =
        await this.prisma.subscriptionPaymentFulfillment.findUniqueOrThrow({
          where: { orderCode: input.orderCode },
        });
      return {
        previousPlanId: fulfillment.previousPlanId,
        planId: fulfillment.planId ?? input.planId,
      };
    }
    throw error;
  }

  async applyDueLifecycleTransitions(
    now: Date,
  ): Promise<AppliedPlanTransition[]> {
    return this.prisma.$transaction(async (tx) => {
      const transitions: AppliedPlanTransition[] = [];
      const due = await tx.subscription.findMany({
        where: {
          status: SubscriptionStatus.ACTIVE,
          currentPeriodEnd: { lt: now },
        },
        include: { plan: true },
      });

      for (const subscription of due) {
        const transition = await this.applyDueTransition(tx, subscription, now);
        if (transition) transitions.push(transition);
      }
      return transitions;
    });
  }

  private async applyDueTransition(
    tx: Prisma.TransactionClient,
    subscription: {
      id: string;
      userId: string;
      nextPlanId: string | null;
      currentPeriodEnd: Date;
      plan: { code: PlanCode; monthlyQuota: number };
    },
    now: Date,
  ): Promise<AppliedPlanTransition | null> {
    if (subscription.nextPlanId) {
      const nextPlan = await tx.subscriptionPlan.findUnique({
        where: { id: subscription.nextPlanId },
      });
      if (nextPlan?.isActive) {
        const applied = await this.renewSubscriptionPeriod(
          tx,
          subscription,
          now,
          {
            planId: nextPlan.id,
            nextPlanId: null,
            monthlyQuota: nextPlan.monthlyQuota,
          },
        );
        if (!applied) return null;
        return {
          userId: subscription.userId,
          subscriptionId: subscription.id,
          previousPlanCode: subscription.plan.code,
          newPlanCode: nextPlan.code,
          idempotencyKey: `plan-change:${subscription.id}:${subscription.currentPeriodEnd.toISOString()}`,
        };
      }
    }

    if (subscription.plan.code === 'FREE') {
      await this.renewSubscriptionPeriod(tx, subscription, now, {
        monthlyQuota: subscription.plan.monthlyQuota,
      });
      return null;
    }

    await tx.subscription.updateMany({
      where: {
        id: subscription.id,
        status: SubscriptionStatus.ACTIVE,
        currentPeriodEnd: subscription.currentPeriodEnd,
      },
      data: { status: SubscriptionStatus.EXPIRED, nextPlanId: null },
    });
    return null;
  }

  private async renewSubscriptionPeriod(
    tx: Prisma.TransactionClient,
    subscription: { id: string; currentPeriodEnd: Date },
    now: Date,
    options: { planId?: string; nextPlanId?: null; monthlyQuota: number },
  ): Promise<boolean> {
    const periodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    const transitioned = await tx.subscription.updateMany({
      where: {
        id: subscription.id,
        status: SubscriptionStatus.ACTIVE,
        currentPeriodEnd: subscription.currentPeriodEnd,
      },
      data: {
        ...(options.planId !== undefined ? { planId: options.planId } : {}),
        ...(options.nextPlanId !== undefined
          ? { nextPlanId: options.nextPlanId }
          : {}),
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
      },
    });
    if (transitioned.count === 0) return false;

    await tx.subscriptionUsage.create({
      data: {
        subscriptionId: subscription.id,
        periodStart: now,
        periodEnd,
        totalQuota: options.monthlyQuota,
      },
    });
    return true;
  }

  async activateFreePlan(input: {
    userId: string;
    planId: string;
    periodStart: Date;
    periodEnd: Date;
    totalQuota: number;
  }): Promise<SubscriptionModel> {
    return this.prisma.$transaction(async (tx) => {
      const subscription = await tx.subscription.findUnique({
        where: { userId: input.userId },
      });
      if (!subscription || subscription.status !== SubscriptionStatus.EXPIRED) {
        throw new Error('Only an expired subscription can switch to Free');
      }

      const updated = await tx.subscription.update({
        where: { id: subscription.id },
        data: {
          planId: input.planId,
          status: SubscriptionStatus.ACTIVE,
          currentPeriodStart: input.periodStart,
          currentPeriodEnd: input.periodEnd,
          nextPlanId: null,
          autoRenew: true,
        },
        include: { plan: true },
      });
      await tx.subscriptionUsage.create({
        data: {
          subscriptionId: subscription.id,
          periodStart: input.periodStart,
          periodEnd: input.periodEnd,
          totalQuota: input.totalQuota,
        },
      });
      return updated;
    });
  }
}
