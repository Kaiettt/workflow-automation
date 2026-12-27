import { Test, TestingModule } from '@nestjs/testing';
import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { AppController } from '../../../apps/api/src/app.controller';
import { AppService } from '../../../apps/api/src/app.service';
import { HealthService } from '../../../apps/api/src/health.service';

describe('AppController', () => {
  let appController: AppController;
  const healthService = {
    check: jest.fn().mockResolvedValue({ status: 'ok' }),
    live: jest.fn().mockReturnValue({ status: 'ok' }),
  };

  beforeEach(async () => {
    healthService.check.mockClear();
    healthService.live.mockClear();
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        AppService,
        {
          provide: HealthService,
          useValue: healthService,
        },
      ],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('root', () => {
    it('should return "Hello World!"', () => {
      expect(appController.getHello()).toBe('Hello World!');
    });
  });

  it('serves liveness independently from readiness', () => {
    expect(appController.getLive()).toEqual({ status: 'ok' });
    expect(healthService.live).toHaveBeenCalledTimes(1);
    expect(healthService.check).not.toHaveBeenCalled();
    expect(
      Reflect.getMetadata(PATH_METADATA, AppController.prototype.getLive),
    ).toBe('health/live');
    expect(
      Reflect.getMetadata(METHOD_METADATA, AppController.prototype.getLive),
    ).toBe(RequestMethod.GET);
  });

  it('keeps the health route as a readiness alias', async () => {
    await expect(appController.getHealth()).resolves.toEqual({ status: 'ok' });
    await expect(appController.getReady()).resolves.toEqual({ status: 'ok' });
    expect(healthService.check).toHaveBeenCalledTimes(2);
    expect(
      Reflect.getMetadata(PATH_METADATA, AppController.prototype.getReady),
    ).toBe('health/ready');
    expect(
      Reflect.getMetadata(PATH_METADATA, AppController.prototype.getHealth),
    ).toBe('health');
  });
});
