import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { PaymentOrderStatus, PaymentProvider, PlanCode } from '@prisma/client';
import { SUBSCRIPTION_PLAN_REPOSITORY } from '@app/subscription';
import type { SubscriptionPlanRepository } from '@app/subscription';
import { PAYMENT_ORDER_REPOSITORY } from '../../domain/repositories';
import type { PaymentOrderRepository } from '../../domain/repositories';
import { VNPayService } from '../../infrastructure/payment/vnpay/vnpay.service';

export class CreateCheckoutCommand {
  constructor(
    public readonly userId: string,
    public readonly planId: string,
    public readonly ipAddress?: string,
  ) {}
}

export interface CheckoutResultDto {
  transactionReference: string;
  paymentUrl: string;
}

@Injectable()
@CommandHandler(CreateCheckoutCommand)
export class CreateCheckoutHandler implements ICommandHandler<
  CreateCheckoutCommand,
  CheckoutResultDto
> {
  private readonly logger = new Logger(CreateCheckoutHandler.name);

  constructor(
    @Inject(PAYMENT_ORDER_REPOSITORY)
    private readonly paymentOrderRepo: PaymentOrderRepository,
    @Inject(SUBSCRIPTION_PLAN_REPOSITORY)
    private readonly planRepo: SubscriptionPlanRepository,
    private readonly vnpayService: VNPayService,
  ) {}

  async execute(command: CreateCheckoutCommand): Promise<CheckoutResultDto> {
    const plan = await this.planRepo.findById(command.planId);
    this.assertCheckoutAllowed(plan);

    const transactionReference = this.createTransactionReference();

    try {
      await this.createPendingOrder(command, plan!, transactionReference);
      const paymentUrl = this.createPaymentUrl(
        command,
        plan!,
        transactionReference,
      );

      this.logCheckoutCreated(transactionReference, plan!);
      return { transactionReference, paymentUrl };
    } catch (error) {
      this.logCheckoutFailure(transactionReference, plan!, error);
      throw error;
    }
  }

  private assertCheckoutAllowed(
    plan: Awaited<ReturnType<SubscriptionPlanRepository['findById']>>,
  ): void {
    if (!plan || !plan.isActive) {
      this.log('payment.checkout.rejected', { reason: 'plan_not_found' });
      throw new NotFoundException('Plan not found');
    }

    if (plan.code === PlanCode.FREE || plan.priceVnd <= 0) {
      this.log('payment.checkout.rejected', {
        reason: 'free_plan',
        planCode: plan.code,
      });
      throw new BadRequestException('Cannot initiate checkout for Free plan');
    }
  }

  private createTransactionReference(now = new Date()): string {
    const pad = (value: number) => value.toString().padStart(2, '0');
    const randomSuffix = Math.floor(Math.random() * 1000)
      .toString()
      .padStart(3, '0');

    return `FP${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}${randomSuffix}`;
  }

  private async createPendingOrder(
    command: CreateCheckoutCommand,
    plan: NonNullable<
      Awaited<ReturnType<SubscriptionPlanRepository['findById']>>
    >,

    transactionReference: string,
  ): Promise<void> {
    await this.paymentOrderRepo.create({
      orderCode: transactionReference,
      userId: command.userId,
      planId: plan.id,
      amountVnd: plan.priceVnd,
      status: PaymentOrderStatus.PENDING,
      provider: PaymentProvider.VNPAY,
    });
  }

  private createPaymentUrl(
    command: CreateCheckoutCommand,
    plan: NonNullable<
      Awaited<ReturnType<SubscriptionPlanRepository['findById']>>
    >,

    transactionReference: string,
  ): string {
    return this.vnpayService.createPaymentUrl({
      transactionReference,
      amount: plan.priceVnd,
      orderInfo: `Thanh toan FlowPilot ${plan.name}`,
      ipAddress: command.ipAddress || '127.0.0.1',
    });
  }

  private logCheckoutCreated(
    transactionReference: string,
    plan: NonNullable<
      Awaited<ReturnType<SubscriptionPlanRepository['findById']>>
    >,
  ): void {
    this.log('payment.checkout.created', {
      transactionReference,
      planCode: plan.code,
      amountVnd: plan.priceVnd,
      status: PaymentOrderStatus.PENDING,
    });
  }

  private logCheckoutFailure(
    transactionReference: string,
    plan: NonNullable<
      Awaited<ReturnType<SubscriptionPlanRepository['findById']>>
    >,

    error: unknown,
  ): void {
    this.logger.error(
      JSON.stringify({
        event: 'payment.checkout.failed',
        transactionReference,
        planCode: plan.code,
        amountVnd: plan.priceVnd,
        errorType: error instanceof Error ? error.name : 'UnknownError',
      }),
    );
  }

  private log(event: string, details: Record<string, string | number>): void {
    this.logger.log(JSON.stringify({ event, ...details }));
  }
}
