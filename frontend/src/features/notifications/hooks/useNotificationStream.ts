import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/features/auth";
import { notificationKeys } from "../api/notifications.api";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8081";

function isNotificationUpdate(value: unknown): boolean {
  if (typeof value !== "object" || value === null || !("event" in value))
    return false;
  if (value.event === "notification.created") {
    return (
      "notification" in value &&
      typeof value.notification === "object" &&
      value.notification !== null
    );
  }
  if (value.event === "notification.read") {
    return (
      "notificationId" in value &&
      typeof value.notificationId === "string" &&
      "readAt" in value &&
      typeof value.readAt === "string"
    );
  }
  return (
    value.event === "notification.all-read" &&
    "readAt" in value &&
    typeof value.readAt === "string"
  );
}

export function useNotificationStream() {
  const token = useAuthStore((state) => state.token);
  const userId = useAuthStore((state) => state.user?.id);
  const client = useQueryClient();

  useEffect(() => {
    if (!token || !userId) return;
    const controller = new AbortController();
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let retryDelay = 1000;
    const scheduleRetry = () => {
      if (controller.signal.aborted) return;
      retryTimer = setTimeout(() => {
        void connect();
      }, retryDelay);
      retryDelay = Math.min(retryDelay * 2, 30000);
    };

    const connect = async () => {
      try {
        const response = await fetch(
          `${API_BASE_URL}/api/notifications/events`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "text/event-stream",
            },
            signal: controller.signal,
          },
        );
        if (!response.ok || !response.body)
          throw new Error("Notification stream unavailable");
        retryDelay = 1000;
        await client.invalidateQueries({
          queryKey: notificationKeys.forUser(userId),
        });
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        while (!controller.signal.aborted) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const chunks = buffer.split(/\r?\n\r?\n/);
          buffer = chunks.pop() ?? "";
          for (const chunk of chunks) {
            const dataLine = chunk
              .split("\n")
              .find((line) => line.startsWith("data:"));
            if (!dataLine) continue;
            try {
              const update: unknown = JSON.parse(dataLine.slice(5).trim());
              if (isNotificationUpdate(update)) {
                await client.invalidateQueries({
                  queryKey: notificationKeys.forUser(userId),
                });
              }
            } catch {
              // Ignore malformed stream frames; the persisted list remains authoritative.
            }
          }
        }
        scheduleRetry();
      } catch {
        if (controller.signal.aborted) return;
        scheduleRetry();
      }
    };

    void connect();
    return () => {
      controller.abort();
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [client, token, userId]);
}
