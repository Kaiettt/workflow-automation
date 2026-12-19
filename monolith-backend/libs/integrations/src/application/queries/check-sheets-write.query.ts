import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { PrismaService } from '@app/database';
import { EncryptionUtil } from '@app/shared/utils/encryption.util';
export class CheckSheetsWriteQuery {
  constructor(
    readonly credentialId: string,
    readonly ownerId: string,
  ) {}
}
@QueryHandler(CheckSheetsWriteQuery)
export class CheckSheetsWriteHandler implements IQueryHandler<CheckSheetsWriteQuery> {
  constructor(private readonly prisma: PrismaService) {}
  async execute({
    credentialId,
    ownerId,
  }: CheckSheetsWriteQuery): Promise<boolean> {
    const key = process.env.ENCRYPTION_KEY;
    if (
      !key ||
      !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(credentialId)
    )
      return false;
    const row = await this.prisma.connectorCredential.findFirst({
      where: { id: credentialId, ownerId, connector: { key: 'google' } },
      select: { encryptedSecret: true },
    });
    if (!row) return false;
    const secret: unknown = JSON.parse(
      EncryptionUtil.decrypt(row.encryptedSecret, key),
    );
    return (
      !!secret &&
      typeof secret === 'object' &&
      'scope' in secret &&
      typeof secret.scope === 'string' &&
      secret.scope
        .split(/\s+/)
        .includes('https://www.googleapis.com/auth/spreadsheets')
    );
  }
}
