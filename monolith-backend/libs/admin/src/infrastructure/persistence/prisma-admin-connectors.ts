import type { Prisma } from '@prisma/client';
import { PrismaService } from '@app/database';
import type { ConnectorFilter } from '@app/admin/application/ports/admin-read.port';
import { AdminConnectorNotFoundError } from '@app/admin/application/errors/admin.errors';

interface WorkflowDefinitionShape {
  nodes?: Array<{
    type?: string;
    data?: {
      nodeType?: string;
      nodeKey?: string;
      credentialId?: string;
    };
  }>;
}

type ConnectorWithUsageFields = Prisma.ConnectorGetPayload<{
  include: { policy: true; _count: { select: { credentials: true } } };
}>;

function connectorSummary(
  connector: ConnectorWithUsageFields,
  workflowCount: number,
) {
  return {
    id: connector.id,
    key: connector.key,
    name: connector.name,
    authType: connector.authType,
    isActive: connector.isActive,
    allowNewCredentials: connector.policy?.allowNewCredentials ?? true,
    revision: connector.policy?.revision ?? 0,
    credentialCount: connector._count.credentials,
    workflowCount,
    createdAt: connector.createdAt,
    updatedAt: connector.policy?.updatedAt ?? connector.createdAt,
  };
}

function findPublishedWorkflowDefinitions(prisma: PrismaService) {
  return prisma.workflow.findMany({
    where: { status: 'PUBLISHED', currentVersionId: { not: null } },
    select: { id: true, currentVersion: { select: { definition: true } } },
  });
}

function forEachWorkflowNodeRef(
  publishedWorkflows: Array<{
    id: string;
    currentVersion: { definition: unknown } | null;
  }>,
  visitor: (
    workflowId: string,
    nodeKey?: string,
    credentialId?: string,
  ) => void,
): void {
  for (const wf of publishedWorkflows) {
    const def = wf.currentVersion?.definition as WorkflowDefinitionShape | null;
    if (!def?.nodes || !Array.isArray(def.nodes)) continue;
    for (const node of def.nodes) {
      const nodeKey = node.data?.nodeType || node.data?.nodeKey || node.type;
      visitor(wf.id, nodeKey, node.data?.credentialId);
    }
  }
}

export async function readAdminConnectors(
  prisma: PrismaService,
  filter: ConnectorFilter,
) {
  const where: Prisma.ConnectorWhereInput = {
    ...(filter.authType ? { authType: filter.authType } : {}),
    ...(filter.isActive !== undefined ? { isActive: filter.isActive } : {}),
    ...(filter.allowNewCredentials !== undefined
      ? filter.allowNewCredentials === false
        ? { policy: { allowNewCredentials: false } }
        : { OR: [{ policy: null }, { policy: { allowNewCredentials: true } }] }
      : {}),
    ...(filter.q
      ? {
          OR: [
            { name: { contains: filter.q, mode: 'insensitive' } },
            { key: { contains: filter.q, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [connectors, total] = await prisma.$transaction([
    prisma.connector.findMany({
      where,
      include: {
        policy: true,
        _count: { select: { credentials: true } },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (filter.page - 1) * filter.pageSize,
      take: filter.pageSize,
    }),
    prisma.connector.count({ where }),
  ]);

  const [publishedWorkflows, nodeTypes, credentials] = await Promise.all([
    findPublishedWorkflowDefinitions(prisma),
    prisma.nodeTypeDefinition.findMany({
      where: { connectorId: { not: null } },
      select: { key: true, connectorId: true },
    }),
    prisma.connectorCredential.findMany({
      select: { id: true, connectorId: true },
    }),
  ]);

  const connectorByNodeKey = new Map<string, string>();
  for (const nt of nodeTypes) {
    if (nt.connectorId) connectorByNodeKey.set(nt.key, nt.connectorId);
  }
  const connectorByCredId = new Map(
    credentials.map((c) => [c.id, c.connectorId]),
  );

  const workflowIdsByConnector = new Map<string, Set<string>>();
  const recordUsage = (connectorId: string | undefined, workflowId: string) => {
    if (!connectorId) return;
    const set = workflowIdsByConnector.get(connectorId) ?? new Set<string>();
    set.add(workflowId);
    workflowIdsByConnector.set(connectorId, set);
  };

  forEachWorkflowNodeRef(publishedWorkflows, (wfId, nodeKey, credId) => {
    if (nodeKey) recordUsage(connectorByNodeKey.get(nodeKey), wfId);
    if (credId) recordUsage(connectorByCredId.get(credId), wfId);
  });

  const items = connectors.map((connector) =>
    connectorSummary(
      connector,
      workflowIdsByConnector.get(connector.id)?.size ?? 0,
    ),
  );

  return { items, total, page: filter.page, pageSize: filter.pageSize };
}

export async function readAdminConnector(prisma: PrismaService, id: string) {
  const connector = await prisma.connector.findUnique({
    where: { id },
    include: {
      policy: true,
      nodeTypes: {
        select: {
          id: true,
          key: true,
          displayName: true,
          category: true,
          isActive: true,
        },
      },
      _count: { select: { credentials: true } },
    },
  });
  if (!connector) throw new AdminConnectorNotFoundError();

  const [publishedWorkflows, credentials] = await Promise.all([
    findPublishedWorkflowDefinitions(prisma),
    prisma.connectorCredential.findMany({
      where: { connectorId: id },
      select: { id: true },
    }),
  ]);

  const nodeTypeKeys = new Set(connector.nodeTypes.map((nt) => nt.key));
  const credIds = new Set(credentials.map((c) => c.id));
  const distinctWorkflows = new Set<string>();

  forEachWorkflowNodeRef(publishedWorkflows, (wfId, nodeKey, credId) => {
    if (
      (nodeKey && nodeTypeKeys.has(nodeKey)) ||
      (credId && credIds.has(credId))
    ) {
      distinctWorkflows.add(wfId);
    }
  });

  return {
    ...connectorSummary(connector, distinctWorkflows.size),
    nodeTypes: connector.nodeTypes,
  };
}
