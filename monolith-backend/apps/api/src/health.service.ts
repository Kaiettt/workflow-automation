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

export interface HealthLiveResponse {
  status: 'ok';
}

@Injectable()
export class HealthService {
  private redisStatus: { value: 'ok' | 'error'; expiresAt: number } | undefined;
  private redisCheck: Promise<'ok' | 'error'> | undefined;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redisReadiness: RedisReadinessPort,
  ) {}

  live(): HealthLiveResponse {
    return { status: 'ok' };
  }

  async check(): Promise<HealthResponse> {
    const [database, redis] = await Promise.all([
      this.prisma.$queryRaw`SELECT 1`
        .then(() => 'ok' as const)
        .catch(() => 'error' as const),
      this.checkRedis(),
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

  private checkRedis(): Promise<'ok' | 'error'> {
    const now = Date.now();
    if (this.redisStatus && this.redisStatus.expiresAt > now) {
      return Promise.resolve(this.redisStatus.value);
    }
    if (this.redisCheck) return this.redisCheck;

    const check = this.redisReadiness
      .ping()
      .then(() => 'ok' as const)
      .catch(() => 'error' as const);
    this.redisCheck = check;
    void check.then((value) => {
      this.redisStatus = {
        value,
        expiresAt: Date.now() + 30_000,
      };
      this.redisCheck = undefined;
    });
    return check;
  }
}
