import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import {
  RegisterCommand,
  RegisterHandler,
} from '@app/auth/application/commands/register.command';
import { UserRepository } from '@app/auth/domain/repositories/user.repository';
import { OtpRepository } from '@app/auth/domain/repositories/otp.repository';
import { RefreshTokenRepository } from '@app/auth/domain/repositories/refresh-token.repository';
import { UserRole } from '@app/auth/domain/enums/user-role.enum';
import { OtpType } from '@app/auth/domain/enums/otp-type.enum';
import {
  SUBSCRIPTION_PROVISIONING_PORT,
  SubscriptionProvisioningPort,
} from '@app/subscription';

describe('RegisterHandler [SCENARIO-SUB-01]', () => {
  let handler: RegisterHandler;
  let userRepo: jest.Mocked<UserRepository>;
  let otpRepo: jest.Mocked<OtpRepository>;
  let refreshTokenRepo: jest.Mocked<RefreshTokenRepository>;
  let jwtService: jest.Mocked<JwtService>;
  let subscriptionProvisioning: jest.Mocked<SubscriptionProvisioningPort>;

  beforeEach(async () => {
    userRepo = {
      findByEmail: jest.fn(),
      findById: jest.fn(),
      findByGoogleId: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      linkGoogleId: jest.fn(),
      invalidateSession: jest.fn(),
    };

    otpRepo = {
      isVerified: jest.fn(),
      consumeVerified: jest.fn(),
      findLatestValid: jest.fn(),
      markAsUsed: jest.fn(),
      save: jest.fn(),
    } as any;

    refreshTokenRepo = {
      save: jest.fn(),
      find: jest.fn(),
      delete: jest.fn(),
    } as any;

    jwtService = {
      sign: jest.fn().mockReturnValue('mock-jwt-token'),
    } as any;

    subscriptionProvisioning = {
      allocateDefaultFreeSubscription: jest.fn().mockResolvedValue({} as any),
      getActiveSubscription: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RegisterHandler,
        { provide: UserRepository, useValue: userRepo },
        { provide: OtpRepository, useValue: otpRepo },
        { provide: RefreshTokenRepository, useValue: refreshTokenRepo },
        { provide: JwtService, useValue: jwtService },
        {
          provide: SUBSCRIPTION_PROVISIONING_PORT,
          useValue: subscriptionProvisioning,
        },
      ],
    }).compile();

    handler = module.get<RegisterHandler>(RegisterHandler);
  });

  it('should auto-allocate FREE subscription tier when a CLIENT user registers [SCENARIO-SUB-01]', async () => {
    otpRepo.isVerified.mockResolvedValue(true);
    userRepo.findByEmail.mockResolvedValue(null);
    userRepo.create.mockResolvedValue('new-client-user-id');

    const command = new RegisterCommand(
      'newclient@example.com',
      'SecurePass123!',
      'New Client',
    );

    const result = await handler.execute(command);

    expect(otpRepo.consumeVerified).toHaveBeenCalledWith(
      command.email,
      OtpType.REGISTER,
    );
    expect(otpRepo.findLatestValid).not.toHaveBeenCalled();
    expect(userRepo.create).toHaveBeenCalled();
    expect(
      subscriptionProvisioning.allocateDefaultFreeSubscription,
    ).toHaveBeenCalledWith('new-client-user-id');
    expect(result.user.id).toBe('new-client-user-id');
    expect(result.user.role).toBe(UserRole.CLIENT);
  });

  it('consumes a supplied OTP before creating the account and saving its session', async () => {
    const email = 'newclient@example.com';
    otpRepo.isVerified.mockResolvedValue(false);
    otpRepo.findLatestValid.mockResolvedValue({
      id: 'otp-id',
      email,
      code: '123456',
      type: OtpType.REGISTER,
      isUsed: false,
      createdAt: new Date('2026-01-01T00:00:00Z'),
      expiresAt: new Date('2026-01-01T00:05:00Z'),
    });
    userRepo.findByEmail.mockResolvedValue(null);
    userRepo.create.mockResolvedValue('client-id');
    jwtService.sign.mockReturnValueOnce('access-token');
    jwtService.sign.mockReturnValueOnce('refresh-token');

    const result = await handler.execute(
      new RegisterCommand(
        ' NewClient@example.com ',
        'SecurePass123!',
        'Client',
        ' 123456 ',
      ),
    );

    expect(otpRepo.findLatestValid).toHaveBeenCalledWith(
      email,
      '123456',
      OtpType.REGISTER,
    );
    expect(otpRepo.markAsUsed).toHaveBeenCalledWith('otp-id');
    expect(otpRepo.consumeVerified).not.toHaveBeenCalled();
    expect(otpRepo.markAsUsed.mock.invocationCallOrder[0]).toBeLessThan(
      userRepo.create.mock.invocationCallOrder[0],
    );
    expect(refreshTokenRepo.save).toHaveBeenCalledWith(
      'client-id',
      'refresh-token',
      604800,
    );
    expect(result).toMatchObject({
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      user: { email },
    });
  });

  it.each([
    [
      undefined,
      'Please verify your email with the OTP code before registering',
    ],
    ['expired', 'Invalid or expired verification code'],
  ])(
    'rejects registration with an unverified email and OTP %s',
    async (otp, message) => {
      otpRepo.isVerified.mockResolvedValue(false);
      otpRepo.findLatestValid.mockResolvedValue(null);

      await expect(
        handler.execute(
          new RegisterCommand(
            'newclient@example.com',
            'SecurePass123!',
            'Client',
            otp,
          ),
        ),
      ).rejects.toThrow(message);

      expect(userRepo.create).not.toHaveBeenCalled();
      expect(refreshTokenRepo.save).not.toHaveBeenCalled();
    },
  );
});
