import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from '../../../apps/api/src/app.controller';
import { AppService } from '../../../apps/api/src/app.service';
import { HealthService } from '../../../apps/api/src/health.service';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        AppService,
        {
          provide: HealthService,
          useValue: { check: jest.fn().mockResolvedValue({ status: 'ok' }) },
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
});
