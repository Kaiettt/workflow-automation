export const NotificationType = {
  WORKFLOW_SUCCEEDED: 'WORKFLOW_SUCCEEDED',
  WORKFLOW_FAILED: 'WORKFLOW_FAILED',
  PAYMENT_SUCCEEDED: 'PAYMENT_SUCCEEDED',
  PLAN_CHANGED: 'PLAN_CHANGED',
} as const;

export type NotificationType =
  (typeof NotificationType)[keyof typeof NotificationType];

export interface NotificationRecord {
  readonly id: string;
  readonly type: NotificationType;
  readonly title: string;
  readonly body: string;
  readonly targetId: string | null;
  readonly readAt: Date | null;
  readonly createdAt: Date;
}

export interface NotificationPage {
  readonly unread: NotificationRecord[];
  readonly read: NotificationRecord[];
  readonly unreadCount: number;
  readonly nextReadCursor: string | null;
}

export interface NotificationInput {
  readonly userId: string;
  readonly idempotencyKey: string;
  readonly type: NotificationType;
  readonly title: string;
  readonly body: string;
  readonly targetId?: string;
}
