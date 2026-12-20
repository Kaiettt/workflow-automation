import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/features/auth";
import { NotificationBell } from "./NotificationBell";

const mocks = vi.hoisted(() => ({
  markRead: vi.fn(),
  markAllRead: vi.fn(),
}));

vi.mock("../hooks/useNotificationStream", () => ({
  useNotificationStream: vi.fn(),
}));
vi.mock("../api/notifications.api", () => ({
  useNotifications: () => ({
    initial: {
      data: {
        unread: [
          {
            id: "notice-1",
            type: "WORKFLOW_FAILED",
            title: "Workflow execution failed",
            body: "Open the workflow to review its execution.",
            targetId: "workflow-1",
            readAt: null,
            createdAt: "2026-12-19T10:00:00.000Z",
          },
        ],
        read: [],
        unreadCount: 1,
        nextReadCursor: null,
      },
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    },
    history: {
      data: undefined,
      hasNextPage: false,
      isFetchingNextPage: false,
      isError: false,
      fetchNextPage: vi.fn(),
    },
    markRead: { mutateAsync: mocks.markRead, isPending: false, isError: false },
    markAllRead: {
      mutate: mocks.markAllRead,
      isPending: false,
      isError: false,
    },
  }),
}));

function CurrentLocation() {
  const location = useLocation();
  return <output aria-label="Current route">{location.pathname}</output>;
}

describe("NotificationBell", () => {
  beforeEach(() => {
    mocks.markRead.mockReset().mockResolvedValue(undefined);
    mocks.markAllRead.mockReset();
    useAuthStore.setState({ token: "access-token" });
  });

  it("shows unread count, marks the selected item read, and opens its workflow", async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={["/workflows"]}>
          <NotificationBell />
          <CurrentLocation />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Thông báo, 1 mục chưa đọc" }),
    );
    expect(screen.getByText("Mở quy trình để xem chi tiết lượt chạy.")).toBeTruthy();
    fireEvent.click(
      await screen.findByRole("button", { name: /Chạy quy trình thất bại/ }),
    );

    await waitFor(() =>
      expect(mocks.markRead).toHaveBeenCalledWith("notice-1"),
    );
    await waitFor(() =>
      expect(screen.getByLabelText("Current route").textContent).toBe(
        "/workflows/workflow-1",
      ),
    );
  });
});
