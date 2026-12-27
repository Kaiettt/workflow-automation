import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import { HealthService } from './health.service';
import type { HealthLiveResponse, HealthResponse } from './health.service';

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

  @Get('health/live')
  getLive(): HealthLiveResponse {
    return this.healthService.live();
  }

  @Get('health/ready')
  getReady(): Promise<HealthResponse> {
    return this.healthService.check();
  }

  @Get('health')
  getHealth(): Promise<HealthResponse> {
    return this.healthService.check();
  }
}
