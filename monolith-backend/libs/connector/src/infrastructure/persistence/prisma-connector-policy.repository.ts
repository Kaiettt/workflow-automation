import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '@app/database';
import {
  ChangeConnectorPolicyParams,
  ConnectorPolicyPort,
  ConnectorPolicySnapshot,
} from '../../application/ports/connector-policy.port';
import { Prisma } from '@prisma/client';

@Injectable()
export class PrismaConnectorPolicyRepository extends ConnectorPolicyPort {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async getPolicy(connectorId: string): Promise<ConnectorPolicySnapshot> {
    const policy = await this.prisma.connectorPolicy.findUnique({
      where: { connectorId },
    });
    if (!policy) {
      return {
        connectorId,
        allowNewCredentials: true,
        revision: 0,
        updatedAt: new Date(),
      };
    }
    return {
      connectorId: policy.connectorId,
      allowNewCredentials: policy.allowNewCredentials,
      revision: policy.revision,
      updatedAt: policy.updatedAt,
    };
  }

  async assertCanCreateCredential(connectorId: string): Promise<void> {
    const policy = await this.getPolicy(connectorId);
    if (!policy.allowNewCredentials) {
      throw new ConflictException({
        code: 'CONNECTOR_NEW_CREDENTIALS_DISABLED',
        message:
          'New credentials for this connector have been disabled by platform administrator',
      });
    }
  }

  async changePolicy(
    params: ChangeConnectorPolicyParams,
  ): Promise<ConnectorPolicySnapshot> {
    const reason = this.validateReason(params.reason);

    return this.prisma.$transaction(async (tx) => {
      await this.acquirePolicyLock(tx);

      await this.assertConnectorExists(tx, params.connectorId);
      const current = await this.getCurrentPolicy(tx, params.connectorId);
      this.assertRevisionMatches(current, params.expectedRevision);

      if (current.allowNewCredentials === params.allowNewCredentials) {
        return current;
      }

      const updated = await this.persistPolicyChange(
        tx,
        params.connectorId,
        params.allowNewCredentials,
        current.revision,
      );
      await this.createPolicyAudit(tx, params, reason, current, updated);

      return this.toSnapshot(updated);
    });
  }

  private validateReason(reason: string | undefined): string {
    const normalizedReason = reason?.trim();
    if (
      !normalizedReason ||
      normalizedReason.length < 5 ||
      normalizedReason.length > 500
    ) {
      throw new BadRequestException('Reason must contain 5–500 characters');
    }
    return normalizedReason;
  }

  private async acquirePolicyLock(tx: Prisma.TransactionClient): Promise<void> {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(7261102)::text`;
  }

  private async assertConnectorExists(
    tx: Prisma.TransactionClient,
    connectorId: string,
  ): Promise<void> {
    const connector = await tx.connector.findUnique({
      where: { id: connectorId },
    });
    if (!connector) {
      throw new NotFoundException('Connector not found');
    }
  }

  private async getCurrentPolicy(
    tx: Prisma.TransactionClient,
    connectorId: string,
  ): Promise<ConnectorPolicySnapshot> {
    const policy = await tx.connectorPolicy.findUnique({
      where: { connectorId },
    });

    return policy
      ? this.toSnapshot(policy)
      : {
          connectorId,
          allowNewCredentials: true,
          revision: 0,
          updatedAt: new Date(),
        };
  }

  private assertRevisionMatches(
    current: ConnectorPolicySnapshot,
    expectedRevision: number,
  ): void {
    if (current.revision !== expectedRevision) {
      throw new ConflictException({
        code: 'STALE_REVISION',
        message: 'Policy changed; reload before continuing',
      });
    }
  }

  private persistPolicyChange(
    tx: Prisma.TransactionClient,
    connectorId: string,
    allowNewCredentials: boolean,
    currentRevision: number,
  ) {
    const revision = currentRevision + 1;
    const data = { allowNewCredentials, revision };

    return tx.connectorPolicy.upsert({
      where: { connectorId },
      create: { connectorId, ...data },
      update: data,
    });
  }

  private async createPolicyAudit(
    tx: Prisma.TransactionClient,
    params: ChangeConnectorPolicyParams,
    reason: string,
    current: ConnectorPolicySnapshot,
    updated: {
      connectorId: string;
      allowNewCredentials: boolean;
      revision: number;
    },
  ): Promise<void> {
    await tx.adminAuditEvent.create({
      data: {
        actorType: 'ADMIN',
        actorId: params.adminId,
        targetType: 'CONNECTOR',
        targetId: params.connectorId,
        action: 'CONNECTOR_POLICY_CHANGED',
        reason,
        before: {
          allowNewCredentials: current.allowNewCredentials,
          revision: current.revision,
        },
        after: {
          allowNewCredentials: updated.allowNewCredentials,
          revision: updated.revision,
        },
      },
    });
  }

  private toSnapshot(policy: {
    connectorId: string;
    allowNewCredentials: boolean;
    revision: number;
    updatedAt: Date;
  }): ConnectorPolicySnapshot {
    return {
      connectorId: policy.connectorId,
      allowNewCredentials: policy.allowNewCredentials,
      revision: policy.revision,
      updatedAt: policy.updatedAt,
    };
  }
}
