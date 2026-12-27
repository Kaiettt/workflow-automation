import { Prisma } from '@prisma/client';
import { PrismaService } from '@app/database';
import { safeExecutionErrorCode } from '@app/execution';
import type { DashboardFilter } from '@app/admin/application/ports/admin-read.port';

export function readAdminDashboard(
  prisma: PrismaService,
  filter: DashboardFilter,
) {
  const where = { queuedAt: { gte: filter.from, lt: filter.to } };
  return prisma.$transaction(
    async (tx) => {
      const [
        accounts,
        workflowCounts,
        workflowActive,
        executionCounts,
        errors,
        trend,
      ] = await Promise.all([
        tx.user.groupBy({ by: ['role', 'isActive'], _count: true }),
        tx.workflow.groupBy({ by: ['status'], _count: true }),
        tx.workflow.count({ where: { active: true } }),
        tx.execution.groupBy({ by: ['status'], where, _count: true }),
        tx.execution.groupBy({
          by: ['errorCode'],
          where: { ...where, status: 'FAILED' },
          _count: true,
        }),
        tx.$queryRaw<{ day: string; status: string; count: number }[]>`
            SELECT to_char(queued_at AT TIME ZONE ${filter.timezone}, 'YYYY-MM-DD') AS day,
                   status::text,
                   COUNT(*)::int AS count
            FROM executions
            WHERE queued_at >= ${filter.from} AND queued_at < ${filter.to}
            GROUP BY 1,2
            ORDER BY 1,2`,
      ]);

      const users = summarizeUsers(accounts);
      const workflows = summarizeWorkflows(workflowCounts, workflowActive);
      const executions = summarizeExecutions(executionCounts);
      const denominator = executions.SUCCESS + executions.FAILED;

      return {
        updatedAt: new Date(),
        from: filter.from,
        to: filter.to,
        timezone: filter.timezone,
        users,
        workflows,
        executions,
        successRate: denominator
          ? (executions.SUCCESS / denominator) * 100
          : null,
        trend,
        errors: summarizeErrors(errors),
      };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
  );
}

function summarizeUsers(
  accounts: Array<{ role: string; isActive: boolean; _count: number }>,
) {
  const users = {
    total: 0,
    clientsActive: 0,
    clientsInactive: 0,
    adminsActive: 0,
  };
  for (const row of accounts) {
    users.total += row._count;
    if (row.role === 'CLIENT') {
      users[row.isActive ? 'clientsActive' : 'clientsInactive'] += row._count;
    } else if (row.isActive) {
      users.adminsActive += row._count;
    }
  }
  return users;
}

function summarizeWorkflows(
  workflowCounts: Array<{ status: string; _count: number }>,
  active: number,
) {
  const workflows: Record<string, number> = {
    total: 0,
    active,
    DRAFT: 0,
    PUBLISHED: 0,
    ARCHIVED: 0,
  };
  for (const row of workflowCounts) {
    workflows[row.status] = row._count;
    workflows.total += row._count;
  }
  return workflows;
}

function summarizeExecutions(
  executionCounts: Array<{ status: string; _count: number }>,
) {
  const executions: Record<string, number> = {
    QUEUED: 0,
    WAITING: 0,
    RUNNING: 0,
    SUCCESS: 0,
    FAILED: 0,
    CANCELLED: 0,
  };
  for (const row of executionCounts) {
    executions[row.status] = row._count;
  }
  return executions;
}

function summarizeErrors(
  errors: Array<{ errorCode: string | null; _count: number }>,
) {
  const errorGroups = new Map<string, number>();
  for (const row of errors) {
    const code = safeExecutionErrorCode(row.errorCode);
    errorGroups.set(code, (errorGroups.get(code) ?? 0) + row._count);
  }
  return [...errorGroups]
    .map(([code, count]) => ({ code, count }))
    .sort((a, b) => b.count - a.count || a.code.localeCompare(b.code));
}
