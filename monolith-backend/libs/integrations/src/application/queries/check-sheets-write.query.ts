import { hasGoogleSheetsWriteScope } from '@app/shared/utils/google-oauth-scopes';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { CredentialVault } from '@app/connector/application/credential-vault';
export class CheckSheetsWriteQuery {
  constructor(
    readonly credentialId: string,
    readonly ownerId: string,
  ) {}
}
@QueryHandler(CheckSheetsWriteQuery)
export class CheckSheetsWriteHandler implements IQueryHandler<CheckSheetsWriteQuery> {
  constructor(private readonly credentialVault: CredentialVault) {}

  async execute({
    credentialId,
    ownerId,
  }: CheckSheetsWriteQuery): Promise<boolean> {
    const credential = await this.credentialVault.findOwned(
      credentialId,
      ownerId,
    );
    if (!credential || credential.connectorKey !== 'google') return false;

    const secret = credential.secret;
    return 'scope' in secret && hasGoogleSheetsWriteScope(secret.scope);
  }
}
