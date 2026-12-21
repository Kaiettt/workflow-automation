import { Module } from '@nestjs/common';
import { AccountAdministrationPort } from './application/ports/account-administration.port';
import { PrismaAccountAdministration } from './infrastructure/persistence/prisma-account-administration';
import { ManageAccountHandler } from './application/commands/manage-account.command';
import { SessionAccessService } from './application/session-access.service';
import { SessionAccessPort } from './application/session-access.port';
import { SessionRevocationWorker } from './infrastructure/session-revocation.worker';
import { CqrsModule } from '@nestjs/cqrs';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { PrismaModule } from '@app/database';
import { SubscriptionModule } from '@app/subscription';

import { UserRepository } from './domain/repositories/user.repository';
import { PrismaUserRepository } from './infrastructure/persistence/prisma-user.repository';
import { OtpRepository } from './domain/repositories/otp.repository';
import { RedisOtpRepository } from './infrastructure/persistence/redis-otp.repository';
import { RefreshTokenRepository } from './domain/repositories/refresh-token.repository';
import { RedisRefreshTokenRepository } from './infrastructure/persistence/redis-refresh-token.repository';
import { EmailService } from './domain/services/email.service';
import { NodemailerEmailService } from './infrastructure/services/email.service';

import { JwtStrategy } from './infrastructure/strategies/jwt.strategy';
import { JwtAuthGuard } from './infrastructure/guards/jwt-auth.guard';
import { RolesGuard } from './infrastructure/guards/roles.guard';

import { RegisterHandler } from './application/commands/register.command';
import { LoginHandler } from './application/commands/login.command';
import { GoogleLoginHandler } from './application/commands/google-login.command';
import { ForgotPasswordHandler } from './application/commands/forgot-password.command';
import { ResetPasswordHandler } from './application/commands/reset-password.command';
import { SendRegisterOtpHandler } from './application/commands/send-register-otp.command';
import { VerifyOtpHandler } from './application/commands/verify-otp.command';
import { RefreshTokenHandler } from './application/commands/refresh-token.command';
import { LogoutHandler } from './application/commands/logout.command';
import { GetCurrentUserHandler } from './application/queries/get-current-user.query';

import { AuthController } from './presentation/http/auth.controller';

const CommandHandlers = [
  RegisterHandler,
  LoginHandler,
  GoogleLoginHandler,
  ForgotPasswordHandler,
  ResetPasswordHandler,
  SendRegisterOtpHandler,
  VerifyOtpHandler,
  RefreshTokenHandler,
  LogoutHandler,
];
const QueryHandlers = [GetCurrentUserHandler];

@Module({
  imports: [
    CqrsModule,
    PrismaModule,
    SubscriptionModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.register({
      secret:
        process.env.JWT_SECRET ||
        'flowpilot-secret-key-for-jwt-signing-minimum-32-chars',
      signOptions: { expiresIn: '7d' },
    }),
  ],
  controllers: [AuthController],
  providers: [
    {
      provide: AccountAdministrationPort,
      useClass: PrismaAccountAdministration,
    },
    ManageAccountHandler,
    SessionAccessService,
    { provide: SessionAccessPort, useExisting: SessionAccessService },
    SessionRevocationWorker,
    {
      provide: UserRepository,
      useClass: PrismaUserRepository,
    },
    {
      provide: OtpRepository,
      useClass: RedisOtpRepository,
    },
    {
      provide: RefreshTokenRepository,
      useClass: RedisRefreshTokenRepository,
    },
    {
      provide: EmailService,
      useClass: NodemailerEmailService,
    },
    JwtStrategy,
    JwtAuthGuard,
    RolesGuard,
    ...CommandHandlers,
    ...QueryHandlers,
  ],
  exports: [
    AccountAdministrationPort,
    SessionAccessService,
    SessionAccessPort,
    UserRepository,
    OtpRepository,
    RefreshTokenRepository,
    EmailService,
    JwtAuthGuard,
    RolesGuard,
    JwtModule,
  ],
})
export class AuthModule {}
