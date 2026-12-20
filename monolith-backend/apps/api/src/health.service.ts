import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '@app/database';
import { RedisReadinessPort } from '@app/execution';

export interface HealthResponse {
  status: 'ok' | 'error';
  checks: {
    database: 'ok' | 'error';
    redis: 'ok' | 'error';
  };
}

@Injectable()
export class HealthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redisReadiness: RedisReadinessPort,
  ) {}

  async check(): Promise<HealthResponse> {
    const [database, redis] = await Promise.all([
      this.prisma.$queryRaw`SELECT 1`
        .then(() => 'ok' as const)
        .catch(() => 'error' as const),
      this.redisReadiness
        .ping()
        .then(() => 'ok' as const)
        .catch(() => 'error' as const),
    ]);

    const response: HealthResponse = {
      status: database === 'ok' && redis === 'ok' ? 'ok' : 'error',
      checks: { database, redis },
    };

    if (response.status === 'error') {
      throw new ServiceUnavailableException(response);
    }

    return response;
  }
}
