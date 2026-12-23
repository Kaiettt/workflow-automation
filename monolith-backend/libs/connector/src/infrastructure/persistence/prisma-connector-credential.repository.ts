import { Injectable } from '@nestjs/common';
import { PrismaService } from '@app/database';
import {
  ConnectorCredentialRepository,
  StoredConnectorCredentialRecord,
} from '../../domain/repositories/connector-credential.repository';
import { ConnectorCredential } from '../../domain/entities/connector-credential.entity';
import { ConnectorCredentialMapper } from './mappers/connector-credential.mapper';

@Injectable()
export class PrismaConnectorCredentialRepository implements ConnectorCredentialRepository {
  constructor(private readonly prisma: PrismaService) {}

  async save(credential: ConnectorCredential): Promise<void> {
    const data = ConnectorCredentialMapper.toPersistence(credential);
    await this.prisma.connectorCredential.upsert({
      where: { id: data.id },
      create: data,
      update: data,
    });
  }

  async create(credential: ConnectorCredential): Promise<ConnectorCredential> {
    const data = ConnectorCredentialMapper.toPersistence(credential);
    const created = await this.prisma.connectorCredential.create({
      data,
    });
    return ConnectorCredentialMapper.toDomain(created);
  }

  async findByOwnerAndConnector(
    ownerId: string,
    connectorId: string,
  ): Promise<ConnectorCredential[]> {
    const rows = await this.prisma.connectorCredential.findMany({
      where: { ownerId, connectorId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row) => ConnectorCredentialMapper.toDomain(row));
  }

  async findStoredById(
    credentialId: string,
  ): Promise<StoredConnectorCredentialRecord | null> {
    const row = await this.prisma.connectorCredential.findUnique({
      where: { id: credentialId },
      include: { connector: { select: { key: true } } },
    });
    if (!row) return null;

    return {
      id: row.id,
      connectorId: row.connectorId,
      ownerId: row.ownerId,
      name: row.name,
      connectorKey: row.connector.key,
      encryptedSecret: row.encryptedSecret,
    };
  }

  async updateSecret(
    credentialId: string,
    encryptedSecret: string,
  ): Promise<void> {
    await this.prisma.connectorCredential.update({
      where: { id: credentialId },
      data: { encryptedSecret },
    });
  }
}
