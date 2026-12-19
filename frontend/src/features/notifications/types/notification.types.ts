export type NotificationType =
  | "WORKFLOW_SUCCEEDED"
  | "WORKFLOW_FAILED"
  | "PAYMENT_SUCCEEDED"
  | "PLAN_CHANGED";

export interface NotificationItem {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  targetId: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface InitialNotificationPage {
  unread: NotificationItem[];
  read: NotificationItem[];
  unreadCount: number;
  nextReadCursor: string | null;
}

export interface ReadNotificationPage {
  items: NotificationItem[];
  nextCursor: string | null;
}

export type NotificationUpdate =
  | { event: "notification.created"; notification: NotificationItem }
  | { event: "notification.read"; notificationId: string; readAt: string }
  | { event: "notification.all-read"; readAt: string };
