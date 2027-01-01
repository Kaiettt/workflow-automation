import { ExecutionProcessor } from '@app/execution/infrastructure/queue/execution.processor';
import { ScheduleProcessor } from '@app/execution/infrastructure/queue/schedule.processor';
import { BillingMaintenanceProcessor } from '@app/payment/infrastructure/queue/billing-maintenance.processor';

describe('BullMQ idle Redis polling', () => {
  it.each([
    ['execution', ExecutionProcessor],
    ['schedule', ScheduleProcessor],
    ['billing maintenance', BillingMaintenanceProcessor],
  ])('configures %s workers with a 30-second drain delay', (_name, type) => {
    expect(Reflect.getMetadata('bullmq:worker_metadata', type)).toMatchObject({
      drainDelay: 30,
    });
  });
});
