import { useRef, useState } from "react";
import {
  Bell,
  CheckCheck,
  CircleAlert,
  CircleCheck,
  CreditCard,
  LoaderCircle,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/features/auth";
import { useNotifications } from "../api/notifications.api";
import { useNotificationStream } from "../hooks/useNotificationStream";
import type { NotificationItem } from "../types/notification.types";
import { notificationText } from "../utils/notification-text";

function NotificationIcon({ item }: { item: NotificationItem }) {
  if (item.type === "WORKFLOW_FAILED")
    return (
      <CircleAlert className="size-4 text-destructive" aria-hidden="true" />
    );
  if (item.type === "WORKFLOW_SUCCEEDED")
    return (
      <CircleCheck className="size-4 text-emerald-600" aria-hidden="true" />
    );
  return <CreditCard className="size-4 text-primary" aria-hidden="true" />;
}

export function NotificationBell() {
  const token = useAuthStore((state) => state.token);
  const navigate = useNavigate();
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const { initial, history, markRead, markAllRead } = useNotifications();
  useNotificationStream();

  if (!token) return null;

  const data = initial.data;
  const olderRead = history.data?.pages.flatMap((page) => page.items) ?? [];
  const readItems = [...(data?.read ?? []), ...olderRead];
  const onScroll = () => {
    const panel = panelRef.current;
    if (!panel || !history.hasNextPage || history.isFetchingNextPage) return;
    if (panel.scrollHeight - panel.scrollTop - panel.clientHeight < 80) {
      void history.fetchNextPage();
    }
  };

  const openNotification = async (item: NotificationItem) => {
    try {
      if (!item.readAt) await markRead.mutateAsync(item.id);
    } catch {
      return;
    }
    setOpen(false);
    if (item.type.startsWith("WORKFLOW_") && item.targetId) {
      navigate(`/workflows/${item.targetId}`);
    } else {
      navigate("/billing");
    }
  };

  return (
    <div className="relative">
      <Button
        variant="ghost"
        size="icon"
        aria-label={
          data?.unreadCount
            ? `Thông báo, ${data.unreadCount} mục chưa đọc`
            : "Thông báo"
        }
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="relative"
      >
        <Bell className="size-4" />
        {(data?.unreadCount ?? 0) > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex min-h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold leading-none text-destructive-foreground">
            {data && data.unreadCount > 99 ? "99+" : data?.unreadCount}
          </span>
        )}
      </Button>

      {open && (
        <div className="absolute right-0 top-full z-[60] mt-2 w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-lg border border-border bg-popover text-popover-foreground shadow-xl">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <h2 className="text-sm font-semibold">Thông báo</h2>
            {(data?.unreadCount ?? 0) > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 gap-1.5 px-2 text-xs"
                disabled={markAllRead.isPending}
                onClick={() => markAllRead.mutate()}
              >
                <CheckCheck className="size-3.5" /> Đánh dấu tất cả đã đọc
              </Button>
            )}
          </div>
          <div
            ref={panelRef}
            onScroll={onScroll}
            className="max-h-[min(70vh,32rem)] overflow-y-auto"
          >
            {markRead.isError && (
              <p role="alert" className="px-4 py-2 text-xs text-destructive">
                Không đánh dấu đã đọc được. Hãy thử lại.
              </p>
            )}
            {markAllRead.isError && (
              <p role="alert" className="px-4 py-2 text-xs text-destructive">
                Không đánh dấu các thông báo là đã đọc được.
              </p>
            )}
            {initial.isPending && (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                Đang tải thông báo…
              </p>
            )}
            {initial.isError && (
              <div className="px-4 py-8 text-center text-sm">
                <p role="alert" className="text-muted-foreground">
                  Không tải được thông báo.
                </p>
                <Button
                  variant="link"
                  size="sm"
                  onClick={() => void initial.refetch()}
                >
                  Thử lại
                </Button>
              </div>
            )}
            {data && data.unread.length + readItems.length === 0 && (
              <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                Bạn đã đọc hết thông báo.
              </p>
            )}
            {data?.unread.map((item) => (
              <NotificationRow
                key={item.id}
                item={item}
                onOpen={openNotification}
              />
            ))}
            {readItems.map((item) => (
              <NotificationRow
                key={item.id}
                item={item}
                onOpen={openNotification}
              />
            ))}
            {history.isFetchingNextPage && (
              <p className="flex items-center justify-center gap-2 px-4 py-3 text-xs text-muted-foreground">
                <LoaderCircle className="size-3.5 animate-spin" /> Đang tải thông báo cũ hơn
              </p>
            )}
            {history.isError && (
              <Button
                variant="link"
                size="sm"
                className="w-full"
                onClick={() => void history.fetchNextPage()}
              >
                Không tải thêm được. Hãy thử lại
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function NotificationRow({
  item,
  onOpen,
}: {
  item: NotificationItem;
  onOpen: (item: NotificationItem) => Promise<void>;
}) {
  const text = notificationText(item);
  return (
    <button
      type="button"
      onClick={() => void onOpen(item)}
      className="flex w-full items-start gap-3 border-b border-border/70 px-4 py-3 text-left transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none"
    >
      <span className="mt-0.5">
        <NotificationIcon item={item} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-start justify-between gap-2">
          <span className="text-sm font-medium">{text.title}</span>
          {!item.readAt && (
            <span
              className="mt-1 size-2 shrink-0 rounded-full bg-primary"
              aria-label="Chưa đọc"
            />
          )}
        </span>
        <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
          {text.body}
        </span>
        <time
          className="mt-1.5 block text-[11px] text-muted-foreground"
          dateTime={item.createdAt}
        >
          {new Date(item.createdAt).toLocaleString('vi-VN')}
        </time>
      </span>
    </button>
  );
}
