import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, Optional, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  SUBSCRIPTION_PROVISIONING_PORT,
  type SubscriptionProvisioningPort,
} from '@app/subscription';
import { User } from '../../domain/entities/user.entity';
import { UserRole } from '../../domain/enums/user-role.enum';
import { UserRepository } from '../../domain/repositories/user.repository';
import { RefreshTokenRepository } from '../../domain/repositories/refresh-token.repository';
import { AuthResultDto } from '../dtos/auth-result.dto';

interface GoogleTokenInfo {
  sub?: string;
  email?: string;
  email_verified?: string;
  name?: string;
  aud?: string;
}

export class GoogleLoginCommand {
  constructor(public readonly idToken: string) {}
}

@CommandHandler(GoogleLoginCommand)
export class GoogleLoginHandler implements ICommandHandler<
  GoogleLoginCommand,
  AuthResultDto
> {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly refreshTokenRepository: RefreshTokenRepository,
    private readonly jwtService: JwtService,
    @Optional()
    @Inject(SUBSCRIPTION_PROVISIONING_PORT)
    private readonly subscriptionProvisioning?: SubscriptionProvisioningPort,
  ) {}

  async execute(command: GoogleLoginCommand): Promise<AuthResultDto> {
    const profile = await this.verifyGoogleIdToken(command.idToken);

    let user = await this.userRepository.findByGoogleId(profile.sub);
    if (!user) {
      user = await this.userRepository.findByEmail(profile.email);
      if (user && user.id) {
        await this.userRepository.linkGoogleId(user.id, profile.sub);
      } else {
        const newUser = User.create({
          email: profile.email,
          googleId: profile.sub,
          passwordHash: null,
          name: profile.name,
          role: UserRole.CLIENT,
        });
        const userId = await this.userRepository.create(newUser);
        if (this.subscriptionProvisioning) {
          await this.subscriptionProvisioning.allocateDefaultFreeSubscription(
            userId,
          );
        }
        user = (await this.userRepository.findById(userId)) ?? newUser;
      }
    }

    if (!user.isActive) {
      throw new UnauthorizedException('Account has been deactivated');
    }

    const userId = user.id!;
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

    const sevenDaysInSeconds = 7 * 24 * 60 * 60;
    await this.refreshTokenRepository.save(
      userId,
      refreshToken,
      sevenDaysInSeconds,
    );

    return {
      accessToken,
      refreshToken,
      user: {
        id: userId,
        email: user.email,
        name: user.name,
        role: user.role,
        isActive: user.isActive,
      },
    };
  }

  private async verifyGoogleIdToken(idToken: string): Promise<{
    sub: string;
    email: string;
    name: string;
  }> {
    let response: Response;
    try {
      response = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`,
      );
    } catch {
      throw new UnauthorizedException('Failed to verify Google token');
    }

    if (!response.ok) {
      throw new UnauthorizedException('Invalid Google token');
    }

    const data = (await response.json()) as GoogleTokenInfo;
    const expectedAud = process.env['GOOGLE_CLIENT_ID']?.trim();
    if (expectedAud && data.aud !== expectedAud) {
      throw new UnauthorizedException('Google token audience mismatch');
    }

    if (!data.sub || !data.email || data.email_verified !== 'true') {
      throw new UnauthorizedException('Google account email is not verified');
    }

    return {
      sub: data.sub,
      email: data.email.toLowerCase().trim(),
      name: data.name?.trim() || data.email.split('@')[0],
    };
  }
}
