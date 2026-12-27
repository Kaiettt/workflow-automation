export interface UserFilter {
  page: number;
  pageSize: number;
  q?: string;
  role?: 'ADMIN' | 'CLIENT';
  isActive?: boolean;
}
export interface DashboardFilter {
  from: Date;
  to: Date;
  timezone: string;
}
export interface ConnectorFilter {
  page: number;
  pageSize: number;
  q?: string;
  authType?: 'NONE' | 'API_KEY' | 'OAUTH2' | 'BASIC';
  isActive?: boolean;
  allowNewCredentials?: boolean;
}
export interface AdminUserSummary {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'CLIENT';
  isActive: boolean;
  revision: number;
  createdAt: Date;
  updatedAt: Date;
}
export interface AdminUserPage {
  items: AdminUserSummary[];
  total: number;
  page: number;
  pageSize: number;
}
export interface AdminUserDetail extends AdminUserSummary {
  counts: {
    workflows: number;
    credentials: number;
    executions: number;
  };
}
export interface AdminUserWorkflow {
  id: string;
  name: string;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  active: boolean;
  updatedAt: Date;
}
export interface AdminUserWorkflowPage {
  items: AdminUserWorkflow[];
  total: number;
  page: number;
  pageSize: number;
}
export interface AdminConnectorSummary {
  id: string;
  key: string;
  name: string;
  authType: 'NONE' | 'API_KEY' | 'OAUTH2' | 'BASIC';
  isActive: boolean;
  allowNewCredentials: boolean;
  revision: number;
  credentialCount: number;
  workflowCount: number;
  createdAt: Date;
  updatedAt: Date;
}
export interface AdminConnectorDetail extends AdminConnectorSummary {
  nodeTypes: Array<{
    id: string;
    key: string;
    displayName: string;
    category: string;
    isActive: boolean;
  }>;
}
export interface AdminConnectorPage {
  items: AdminConnectorSummary[];
  total: number;
  page: number;
  pageSize: number;
}
export interface AdminDashboard {
  updatedAt: Date;
  from: Date;
  to: Date;
  timezone: string;
  users: {
    total: number;
    clientsActive: number;
    clientsInactive: number;
    adminsActive: number;
  };
  workflows: Record<string, number>;
  executions: Record<string, number>;
  successRate: number | null;
  trend: Array<{ day: string; status: string; count: number }>;
  errors: Array<{ code: string; count: number }>;
}
import type {
  NodeTypeFilter,
  NodeTypeAdminPage,
  NodeTypeAdminDetail,
} from '@app/admin/application/types/node-type-admin.types';
import type {
  AdminExecutionFilter,
  AdminExecutionPage,
  AdminExecutionDetail,
} from '@app/admin/application/types/admin-execution.types';
import type {
  AdminAuditFilter,
  AdminAuditPage,
  AdminAuditDetail,
} from '@app/admin/application/types/admin-audit.types';
import type {
  AdminBillingPayment,
  AdminBillingPlan,
  AdminBillingRevenue,
  AdminBillingRevenueFilter,
  AdminBillingSubscription,
  AdminBillingSubscriptionFilter,
  AdminBillingPaymentFilter,
  AdminBillingPage,
} from '@app/admin/application/types/admin-billing.types';
export abstract class AdminReadPort {
  abstract auditEvents(filter: AdminAuditFilter): Promise<AdminAuditPage>;
  abstract auditEvent(id: string): Promise<AdminAuditDetail | null>;
  abstract executions(
    filter: AdminExecutionFilter,
  ): Promise<AdminExecutionPage>;
  abstract execution(id: string): Promise<AdminExecutionDetail | null>;
  abstract nodeTypes(filter: NodeTypeFilter): Promise<NodeTypeAdminPage>;
  abstract nodeType(key: string): Promise<NodeTypeAdminDetail>;
  abstract users(filter: UserFilter): Promise<AdminUserPage>;
  abstract user(id: string): Promise<AdminUserDetail>;
  abstract workflows(
    id: string,
    filter: UserFilter,
  ): Promise<AdminUserWorkflowPage>;
  abstract dashboard(filter: DashboardFilter): Promise<AdminDashboard>;
  abstract connectors(filter: ConnectorFilter): Promise<AdminConnectorPage>;
  abstract connector(id: string): Promise<AdminConnectorDetail>;
  abstract billingPlans(): Promise<AdminBillingPlan[]>;
  abstract billingSubscriptions(
    filter: AdminBillingSubscriptionFilter,
  ): Promise<AdminBillingPage<AdminBillingSubscription>>;
  abstract billingPayments(
    filter: AdminBillingPaymentFilter,
  ): Promise<AdminBillingPage<AdminBillingPayment>>;
  abstract billingRevenue(
    filter: AdminBillingRevenueFilter,
  ): Promise<AdminBillingRevenue[]>;
}
