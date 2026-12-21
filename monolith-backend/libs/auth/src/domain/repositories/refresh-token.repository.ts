export abstract class RefreshTokenRepository {
  abstract save(
    userId: string,
    token: string,
    ttlSeconds: number,
  ): Promise<void>;
  abstract validate(userId: string, token: string): Promise<boolean>;
  abstract rotate(
    userId: string,
    current: string,
    replacement: string,
    ttlSeconds: number,
  ): Promise<boolean>;
  abstract revoke(userId: string): Promise<void>;
  abstract revokeBefore(userId: string, sessionVersion: number): Promise<void>;
}
