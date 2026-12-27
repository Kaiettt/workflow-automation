import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@app/database';
import { AdminReadPort } from '@app/admin/application/ports/admin-read.port';
import type {
  ConnectorFilter,
  DashboardFilter,
  AdminConnectorDetail,
  AdminConnectorPage,
  AdminDashboard,
  AdminUserDetail,
  AdminUserPage,
  AdminUserWorkflowPage,
  UserFilter,
} from '@app/admin/application/ports/admin-read.port';
import type {
  AdminBillingPaymentFilter,
  AdminBillingRevenueFilter,
  AdminBillingSubscriptionFilter,
} from '@app/admin/application/types/admin-billing.types';
import { AdminAccountNotFoundError } from '@app/admin/application/errors/admin.errors';
import {
  readAdminNodeTypes,
  readAdminNodeType,
} from './prisma-admin-node-types';
import type { NodeTypeFilter } from '@app/admin/application/types/node-type-admin.types';
import type { AdminExecutionFilter } from '@app/admin/application/types/admin-execution.types';
import {
  readAdminExecutions,
  readAdminExecution,
} from './prisma-admin-executions';
import type { AdminAuditFilter } from '@app/admin/application/types/admin-audit.types';
import {
  readAdminAuditEvents,
  readAdminAuditEvent,
} from './prisma-admin-audit';
import { readAdminDashboard } from './prisma-admin-dashboard';
import {
  readAdminConnector,
  readAdminConnectors,
} from './prisma-admin-connectors';
import {
  readAdminBillingPayments,
  readAdminBillingPlans,
  readAdminBillingRevenue,
  readAdminBillingSubscriptions,
} from './prisma-admin-billing';

const userSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  isActive: true,
  revision: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class PrismaAdminRead extends AdminReadPort {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  auditEvents(filter: AdminAuditFilter) {
    return readAdminAuditEvents(this.prisma, filter);
  }

  auditEvent(id: string) {
    return readAdminAuditEvent(this.prisma, id);
  }

  executions(filter: AdminExecutionFilter) {
    return readAdminExecutions(this.prisma, filter);
  }

  execution(id: string) {
    return readAdminExecution(this.prisma, id);
  }

  nodeTypes(filter: NodeTypeFilter) {
    return readAdminNodeTypes(this.prisma, filter);
  }

  nodeType(key: string) {
    return readAdminNodeType(this.prisma, key);
  }

  async users(filter: UserFilter): Promise<AdminUserPage> {
    const where: Prisma.UserWhereInput = {
      ...(filter.role ? { role: filter.role } : {}),
      ...(filter.isActive !== undefined ? { isActive: filter.isActive } : {}),
      ...(filter.q
        ? {
            OR: [
              { name: { contains: filter.q, mode: 'insensitive' } },
              { email: { contains: filter.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        select: userSelect,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (filter.page - 1) * filter.pageSize,
        take: filter.pageSize,
      }),
      this.prisma.user.count({ where }),
    ]);
    return { items, total, page: filter.page, pageSize: filter.pageSize };
  }

  async user(id: string): Promise<AdminUserDetail> {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        ...userSelect,
        _count: {
          select: { ownedWorkflows: true, connectorCredentials: true },
        },
      },
    });
    if (!user) throw new AdminAccountNotFoundError();
    const executions = await this.prisma.execution.count({
      where: { workflow: { ownerId: id } },
    });
    const { _count, ...summary } = user;
    return {
      ...summary,
      counts: {
        workflows: _count.ownedWorkflows,
        credentials: _count.connectorCredentials,
        executions,
      },
    };
  }

  async workflows(
    id: string,
    filter: UserFilter,
  ): Promise<AdminUserWorkflowPage> {
    if (!(await this.prisma.user.count({ where: { id } }))) {
      throw new AdminAccountNotFoundError();
    }
    const where = { ownerId: id };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.workflow.findMany({
        where,
        select: {
          id: true,
          name: true,
          status: true,
          active: true,
          updatedAt: true,
        },
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        skip: (filter.page - 1) * filter.pageSize,
        take: filter.pageSize,
      }),
      this.prisma.workflow.count({ where }),
    ]);
    return { items, total, page: filter.page, pageSize: filter.pageSize };
  }

  dashboard(filter: DashboardFilter): Promise<AdminDashboard> {
    return readAdminDashboard(this.prisma, filter);
  }

  connectors(filter: ConnectorFilter): Promise<AdminConnectorPage> {
    return readAdminConnectors(this.prisma, filter);
  }

  connector(id: string): Promise<AdminConnectorDetail> {
    return readAdminConnector(this.prisma, id);
  }

  billingPlans() {
    return readAdminBillingPlans(this.prisma);
  }

  billingSubscriptions(filter: AdminBillingSubscriptionFilter) {
    return readAdminBillingSubscriptions(this.prisma, filter);
  }

  billingPayments(filter: AdminBillingPaymentFilter) {
    return readAdminBillingPayments(this.prisma, filter);
  }

  billingRevenue(filter: AdminBillingRevenueFilter) {
    return readAdminBillingRevenue(this.prisma, filter);
  }
}
