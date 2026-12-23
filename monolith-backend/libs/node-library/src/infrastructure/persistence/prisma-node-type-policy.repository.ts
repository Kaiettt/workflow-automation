import { Injectable } from '@nestjs/common';
import { PrismaService } from '@app/database';
import { NodeTypePolicyPort } from '../../application/ports/node-type-policy.port';
import {
  ChangeNodeTypeStatusParams,
  NodeTypePolicyError,
  NodeTypePolicySnapshot,
  planNodeTypeStatusChange,
} from '../../domain/node-type-policy';
import { Prisma } from '@prisma/client';

@Injectable()
export class PrismaNodeTypePolicyRepository extends NodeTypePolicyPort {
  constructor(private readonly prisma: PrismaService) {
    super();
  }
  async isExecutionAllowed(key: string): Promise<boolean> {
    const policy = await this.prisma.nodeTypePolicy.findUnique({
      where: { nodeTypeKey: key },
      select: { isExecutionAllowed: true },
    });
    return policy?.isExecutionAllowed ?? true;
  }
  changeStatus(
    params: ChangeNodeTypeStatusParams,
  ): Promise<NodeTypePolicySnapshot> {
    return this.prisma.$transaction(async (tx) => {
      await this.acquireStatusLock(tx);

      const definition = await this.findDefinition(tx, params.nodeTypeKey);
      if (!definition) {
        throw new NodeTypePolicyError(
          'NODE_TYPE_NOT_FOUND',
          'Node type not found',
        );
      }

      const current = this.toSnapshot(definition);
      const next = planNodeTypeStatusChange(current, params);
      if (!next.changed) return current;

      const updated = await this.persistPolicy(tx, definition.key, next);
      await this.createStatusAudit(tx, definition, params, current, next);
      return updated;
    });
  }

  private async acquireStatusLock(tx: Prisma.TransactionClient): Promise<void> {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(7261103)::text`;
  }

  private async findDefinition(
    tx: Prisma.TransactionClient,
    nodeTypeKey: string,
  ) {
    return tx.nodeTypeDefinition.findUnique({
      where: { key: nodeTypeKey },
      include: { policy: true },
    });
  }

  private toSnapshot(definition: {
    key: string;
    updatedAt: Date;
    policy: {
      isCatalogVisible: boolean;
      isExecutionAllowed: boolean;
      revision: number;
      updatedAt: Date;
    } | null;
  }): NodeTypePolicySnapshot {
    if (definition.policy) {
      return {
        nodeTypeKey: definition.key,
        isCatalogVisible: definition.policy.isCatalogVisible,
        isExecutionAllowed: definition.policy.isExecutionAllowed,
        revision: definition.policy.revision,
        updatedAt: definition.policy.updatedAt,
      };
    }

    return {
      nodeTypeKey: definition.key,
      isCatalogVisible: true,
      isExecutionAllowed: true,
      revision: 0,
      updatedAt: definition.updatedAt,
    };
  }

  private persistPolicy(
    tx: Prisma.TransactionClient,
    nodeTypeKey: string,
    next: ReturnType<typeof planNodeTypeStatusChange>,
  ) {
    const data = {
      isCatalogVisible: next.isCatalogVisible,
      isExecutionAllowed: next.isExecutionAllowed,
      revision: next.revision,
    };

    return tx.nodeTypePolicy.upsert({
      where: { nodeTypeKey },
      create: { nodeTypeKey, ...data },
      update: data,
    });
  }

  private async createStatusAudit(
    tx: Prisma.TransactionClient,
    definition: { id: string; key: string },
    params: ChangeNodeTypeStatusParams,
    current: NodeTypePolicySnapshot,
    next: ReturnType<typeof planNodeTypeStatusChange>,
  ): Promise<void> {
    await tx.adminAuditEvent.create({
      data: {
        actorType: 'ADMIN',
        actorId: params.adminId,
        targetType: 'NODE_TYPE',
        targetId: definition.id,
        action: 'NODE_TYPE_STATUS_CHANGED',
        reason: next.reason,
        before: {
          key: definition.key,
          isCatalogVisible: current.isCatalogVisible,
          isExecutionAllowed: current.isExecutionAllowed,
          revision: current.revision,
        },
        after: {
          key: definition.key,
          isCatalogVisible: next.isCatalogVisible,
          isExecutionAllowed: next.isExecutionAllowed,
          revision: next.revision,
        },
      },
    });
  }
}
