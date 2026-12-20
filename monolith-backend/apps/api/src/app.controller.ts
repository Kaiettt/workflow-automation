import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import { HealthResponse, HealthService } from './health.service';

@Controller('api')
export class AppController {
  constructor(
    private readonly appService: AppService,
    private readonly healthService: HealthService,
  ) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('health')
  getHealth(): Promise<HealthResponse> {
    return this.healthService.check();
  }
}
