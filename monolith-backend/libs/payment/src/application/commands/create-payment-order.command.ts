import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { PaymentOrderStatus, PaymentProvider, PlanCode } from '@prisma/client';
import { SUBSCRIPTION_PLAN_REPOSITORY } from '@app/subscription';
import type { SubscriptionPlanRepository } from '@app/subscription';
import { PAYMENT_ORDER_REPOSITORY } from '../../domain/repositories';
import type { PaymentOrderRepository } from '../../domain/repositories';
import { VNPaySigner } from '../services/vnpay-signer.service';

export class CreatePaymentOrderCommand {
  constructor(
    public readonly userId: string,
    public readonly planCode: PlanCode,
    public readonly ipAddress?: string,
  ) {}
}

export interface CheckoutResultDto {
  orderId: string;
  orderCode: string;
  amountVnd: number;
  paymentUrl: string;
}

@Injectable()
@CommandHandler(CreatePaymentOrderCommand)
export class CreatePaymentOrderHandler implements ICommandHandler<
  CreatePaymentOrderCommand,
  CheckoutResultDto
> {
  constructor(
    @Inject(PAYMENT_ORDER_REPOSITORY)
    private readonly paymentOrderRepo: PaymentOrderRepository,
    @Inject(SUBSCRIPTION_PLAN_REPOSITORY)
    private readonly planRepo: SubscriptionPlanRepository,
  ) {}

  async execute(
    command: CreatePaymentOrderCommand,
  ): Promise<CheckoutResultDto> {
    const plan = await this.planRepo.findByCode(command.planCode);
    this.assertPaidPlan(plan, command.planCode);

    const orderCode = this.createOrderCode();
    const order = await this.createPendingOrder(command, plan!, orderCode);
    const paymentUrl = this.createPaymentUrl(command, plan!, orderCode);

    return {
      orderId: order.id,
      orderCode,
      amountVnd: plan!.priceVnd,
      paymentUrl,
    };
  }

  private assertPaidPlan(
    plan: Awaited<ReturnType<SubscriptionPlanRepository['findByCode']>>,
    planCode: PlanCode,
  ): void {
    if (!plan) {
      throw new NotFoundException(`Plan ${planCode} not found`);
    }

    if (plan.code === PlanCode.FREE || plan.priceVnd <= 0) {
      throw new BadRequestException('Cannot initiate checkout for Free plan');
    }
  }

  private createOrderCode(now = new Date()): string {
    const randomSuffix = Math.floor(Math.random() * 1000)
      .toString()
      .padStart(3, '0');
    return `${now.getTime()}${randomSuffix}`;
  }

  private createPendingOrder(
    command: CreatePaymentOrderCommand,
    plan: NonNullable<
      Awaited<ReturnType<SubscriptionPlanRepository['findByCode']>>
    >,
    orderCode: string,
  ) {
    return this.paymentOrderRepo.create({
      orderCode,
      userId: command.userId,
      planId: plan.id,
      amountVnd: plan.priceVnd,
      status: PaymentOrderStatus.PENDING,
      provider: PaymentProvider.VNPAY,
    });
  }

  private createPaymentUrl(
    command: CreatePaymentOrderCommand,
    plan: NonNullable<
      Awaited<ReturnType<SubscriptionPlanRepository['findByCode']>>
    >,
    orderCode: string,
  ): string {
    const now = new Date();
    const tmnCode = process.env.VNPAY_TMN_CODE!;
    const hashSecret = process.env.VNPAY_HASH_SECRET!;
    const paymentUrlEndpoint = process.env.VNPAY_PAYMENT_URL!;

    const params: Record<string, string | number> = {
      vnp_Version: '2.1.0',
      vnp_Command: 'pay',
      vnp_TmnCode: tmnCode,
      vnp_Amount: plan.priceVnd * 100,
      vnp_CurrCode: 'VND',
      vnp_TxnRef: orderCode,
      vnp_OrderInfo: `Thanh toan FlowPilot ${plan.name}`,
      vnp_OrderType: 'other',
      vnp_Locale: 'vn',
      vnp_ReturnUrl: process.env.VNPAY_RETURN_URL!,
      vnp_IpAddr: command.ipAddress || '127.0.0.1',
      vnp_CreateDate: this.formatCreateDate(now),
    };

    const secureHash = VNPaySigner.sign(params, hashSecret);
    const queryString = VNPaySigner.buildCanonicalQuery(params);
    return `${paymentUrlEndpoint}?${queryString}&vnp_SecureHash=${secureHash}`;
  }

  private formatCreateDate(now: Date): string {
    const pad = (value: number) => value.toString().padStart(2, '0');
    return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  }
}
