import { INestApplication, ValidationPipe } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuthController } from '@app/auth/presentation/http/auth.controller';
import { RefreshTokenHandler } from '@app/auth/application/commands/refresh-token.command';
import { LogoutHandler } from '@app/auth/application/commands/logout.command';
import { UserRepository } from '@app/auth/domain/repositories/user.repository';
import { RefreshTokenRepository } from '@app/auth/domain/repositories/refresh-token.repository';
import { JwtStrategy } from '@app/auth/infrastructure/strategies/jwt.strategy';
import { AuthenticatedUser } from '@app/auth/infrastructure/decorators/current-user.decorator';
import { UserRole } from '@app/auth/domain/enums/user-role.enum';

describe('POST /api/auth/logout (AC-105)', () => {
  let app: INestApplication;
  let version: number;
  let refreshToken: string;
  let accessToken: string;
  const testSecret = 'local-logout-test-key';
  const originalSecret = process.env.JWT_SECRET;
  const user: AuthenticatedUser = {
    id: 'user-1',
    email: 'user@example.test',
    name: 'Client',
    role: UserRole.CLIENT,
    sessionVersion: 0,
  };

  beforeAll(async () => {
    process.env.JWT_SECRET = testSecret;
    const module = await Test.createTestingModule({
      imports: [
        CqrsModule.forRoot(),
        JwtModule.register({ secret: testSecret }),
      ],
      controllers: [AuthController],
      providers: [
        RefreshTokenHandler,
        LogoutHandler,
        JwtStrategy,
        {
          provide: UserRepository,
          useValue: {
            findById: () =>
              Promise.resolve({
                ...user,
                isActive: true,
                sessionVersion: version,
              }),
            invalidateSession: (_id: string, expectedVersion: number) => {
              if (expectedVersion === version) version++;
              return Promise.resolve();
            },
          },
        },
        {
          provide: RefreshTokenRepository,
          useValue: {
            validate: (_id: string, supplied: string) =>
              Promise.resolve(supplied === refreshToken),
            rotate: (_id: string, current: string, replacement: string) => {
              if (current !== refreshToken) return Promise.resolve(false);
              refreshToken = replacement;
              return Promise.resolve(true);
            },
          },
        },
      ],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();
  });

  beforeEach(() => {
    version = 0;
    refreshToken = app
      .get(JwtService)
      .sign({ sub: user.id, type: 'refresh', sessionVersion: 0 });
    accessToken = app.get(JwtService).sign({ sub: user.id, sessionVersion: 0 });
  });

  afterAll(async () => {
    await app?.close();
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  });

  it('requires an authenticated session to log out', async () => {
    await request(app.getHttpServer()).post('/api/auth/logout').expect(401);
  });

  it('rejects refresh after logout even before the cached token is removed', async () => {
    const server = app.getHttpServer();
    await request(server)
      .post('/api/auth/logout')
      .auth(accessToken, { type: 'bearer' })
      .expect(204);
    await request(server)
      .post('/api/auth/refresh')
      .send({ refreshToken })
      .expect(401);
  });

  it('rotates the current token before logout and revokes the replacement after logout', async () => {
    const server = app.getHttpServer();
    const original = refreshToken;
    await request(server)
      .post('/api/auth/refresh')
      .send({ refreshToken: original })
      .expect(200);
    expect(refreshToken).not.toBe(original);
    await request(server)
      .post('/api/auth/refresh')
      .send({ refreshToken: original })
      .expect(401);

    await request(server)
      .post('/api/auth/logout')
      .auth(accessToken, { type: 'bearer' })
      .expect(204);
    await request(server)
      .post('/api/auth/refresh')
      .send({ refreshToken })
      .expect(401);
  });
});
