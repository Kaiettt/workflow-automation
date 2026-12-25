import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import {
  ConflictException,
  BadRequestException,
  Inject,
  Optional,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { SUBSCRIPTION_PROVISIONING_PORT } from '@app/subscription';
import type { SubscriptionProvisioningPort } from '@app/subscription';
import { UserRole } from '../../domain/enums/user-role.enum';
import { User } from '../../domain/entities/user.entity';
import { UserRepository } from '../../domain/repositories/user.repository';
import { OtpRepository } from '../../domain/repositories/otp.repository';
import { RefreshTokenRepository } from '../../domain/repositories/refresh-token.repository';
import { OtpType } from '../../domain/enums/otp-type.enum';
import type { AuthResultDto, TokenResponseDto } from '../dtos/auth-result.dto';

const REFRESH_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60;

export class RegisterCommand {
  constructor(
    public readonly email: string,
    public readonly password: string,
    public readonly name: string,
    public readonly otp?: string,
    public readonly role?: UserRole,
  ) {}
}

@CommandHandler(RegisterCommand)
export class RegisterHandler implements ICommandHandler<
  RegisterCommand,
  AuthResultDto
> {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly otpRepository: OtpRepository,
    private readonly refreshTokenRepository: RefreshTokenRepository,
    private readonly jwtService: JwtService,
    @Optional()
    @Inject(SUBSCRIPTION_PROVISIONING_PORT)
    private readonly subscriptionProvisioning?: SubscriptionProvisioningPort,
  ) {}

  async execute(command: RegisterCommand): Promise<AuthResultDto> {
    const email = command.email.toLowerCase().trim();
    await this.consumeRegistrationVerification(email, command.otp);
    if (await this.userRepository.findByEmail(email)) {
      throw new ConflictException('User with this email already exists');
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(command.password, salt);

    const user = User.create({
      email,
      passwordHash,
      name: command.name,
      role: UserRole.CLIENT,
      isActive: true,
    });

    const userId = await this.userRepository.create(user);

    // Auto-allocate FREE subscription tier for CLIENT users [SCENARIO-SUB-01]
    if (user.role === UserRole.CLIENT && this.subscriptionProvisioning) {
      await this.subscriptionProvisioning.allocateDefaultFreeSubscription(
        userId,
      );
    }

    const tokens = await this.issueSessionTokens(userId, user);
    return {
      ...tokens,
      user: {
        id: userId,
        email: user.email,
        name: user.name,
        role: user.role,
        isActive: user.isActive,
      },
    };
  }

  private async consumeRegistrationVerification(email: string, otp?: string) {
    if (await this.otpRepository.isVerified(email, OtpType.REGISTER)) {
      await this.otpRepository.consumeVerified(email, OtpType.REGISTER);
      return;
    }
    if (!otp) {
      throw new BadRequestException(
        'Please verify your email with the OTP code before registering',
      );
    }

    const validOtp = await this.otpRepository.findLatestValid(
      email,
      otp.trim(),
      OtpType.REGISTER,
    );
    if (!validOtp) {
      throw new BadRequestException('Invalid or expired verification code');
    }
    await this.otpRepository.markAsUsed(validOtp.id);
  }

  private async issueSessionTokens(
    userId: string,
    user: User,
  ): Promise<TokenResponseDto> {
    const payload = {
      sub: userId,
      email: user.email,
      role: user.role,
      sessionVersion: user.sessionVersion,
    };

    const accessToken = this.jwtService.sign(payload, { expiresIn: '15m' });
    const refreshToken = this.jwtService.sign(
      { sub: userId, type: 'refresh', sessionVersion: user.sessionVersion },
      { expiresIn: '7d' },
    );

    await this.refreshTokenRepository.save(
      userId,
      refreshToken,
      REFRESH_TOKEN_TTL_SECONDS,
    );
    return { accessToken, refreshToken };
  }
}
