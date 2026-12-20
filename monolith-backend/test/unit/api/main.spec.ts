import { NestExpressApplication } from '@nestjs/platform-express';
import { configureShutdownHooks } from '../../../apps/api/src/main';

describe('API lifecycle', () => {
  it('enables Nest shutdown hooks during bootstrap', () => {
    const enableShutdownHooks = jest.fn();

    configureShutdownHooks({
      enableShutdownHooks,
    } as unknown as NestExpressApplication);

    expect(enableShutdownHooks).toHaveBeenCalledTimes(1);
  });
});
