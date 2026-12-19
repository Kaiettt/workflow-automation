import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiClient } from "@/shared/api/http-client";
import { useAuthStore } from "@/features/auth";
import type {
  InitialNotificationPage,
  ReadNotificationPage,
} from "../types/notification.types";

export const notificationKeys = {
  all: ["notifications"] as const,
  forUser: (userId: string) => ["notifications", userId] as const,
  initial: (userId: string) => ["notifications", userId, "initial"] as const,
  history: (userId: string, cursor: string) =>
    ["notifications", userId, "read-history", cursor] as const,
};

export const notificationsApi = {
  async listInitial(): Promise<InitialNotificationPage> {
    const response =
      await apiClient.get<InitialNotificationPage>("/api/notifications");
    return response.data;
  },
  async listReadHistory(cursor: string): Promise<ReadNotificationPage> {
    const response = await apiClient.get<ReadNotificationPage>(
      "/api/notifications/read-history",
      { params: { cursor } },
    );
    return response.data;
  },
  async markRead(id: string): Promise<void> {
    await apiClient.patch(`/api/notifications/${id}/read`);
  },
  async markAllRead(): Promise<void> {
    await apiClient.patch("/api/notifications/read-all");
  },
};

export function useNotifications() {
  const client = useQueryClient();
  const userId = useAuthStore((state) => state.user?.id);
  const initial = useQuery({
    queryKey: notificationKeys.initial(userId ?? "anonymous"),
    queryFn: notificationsApi.listInitial,
    enabled: Boolean(userId),
  });
  const history = useInfiniteQuery({
    queryKey: notificationKeys.history(
      userId ?? "anonymous",
      initial.data?.nextReadCursor ?? "none",
    ),
    initialPageParam: initial.data?.nextReadCursor ?? "",
    enabled:
      Boolean(userId) &&
      initial.isSuccess &&
      initial.data.nextReadCursor !== null,
    queryFn: ({ pageParam }) => notificationsApi.listReadHistory(pageParam),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
  const markRead = useMutation({
    mutationFn: notificationsApi.markRead,
    onSuccess: () =>
      client.invalidateQueries({
        queryKey: notificationKeys.forUser(userId ?? "anonymous"),
      }),
  });
  const markAllRead = useMutation({
    mutationFn: notificationsApi.markAllRead,
    onSuccess: () =>
      client.invalidateQueries({
        queryKey: notificationKeys.forUser(userId ?? "anonymous"),
      }),
  });
  return { initial, history, markRead, markAllRead };
}
