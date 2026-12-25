import { describe, expect, it, vi, beforeEach } from "vitest";
import { act, render, screen } from "@testing-library/react";
import {
  NotificationProvider,
  useNotifications,
  NOTIFICATION_TYPES,
} from "@/lib/notifications";
import Toast from "@/components/layout/Toast";
import ToastContainer from "@/components/layout/ToastContainer";

// Mock next/navigation
const mockRouter = {
  replace: vi.fn(),
};

vi.mock("next/navigation", () => ({
  useRouter: () => mockRouter,
  useSearchParams: () => new URLSearchParams(),
}));

const renderWithProvider = (ui) => {
  return render(<NotificationProvider>{ui}</NotificationProvider>);
};

describe("Notification Provider & Hook", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("provides notification context to children", () => {
    let showNotification;

    function TestComponent() {
      const { showNotification: showNotif, notifications } = useNotifications();
      showNotification = showNotif;
      return <div data-testid="notif-count">{notifications.length}</div>;
    }

    renderWithProvider(<TestComponent />);

    expect(screen.getByTestId("notif-count")).toHaveTextContent("0");

    act(() => {
      showNotification({ type: "success", message: "Test message" });
    });

    expect(screen.getByTestId("notif-count")).toHaveTextContent("1");
  });

  it("showNotification accepts different types", () => {
    let showNotification;
    let notifications;

    function TestComponent() {
      const { showNotification: showNotif, notifications: notifs } =
        useNotifications();
      showNotification = showNotif;
      notifications = notifs;
      return <div data-testid="notif-count">{notifications.length}</div>;
    }

    renderWithProvider(<TestComponent />);

    act(() => {
      showNotification({ type: "success", message: "Success!" });
      showNotification({ type: "error", message: "Error!" });
      showNotification({ type: "warning", message: "Warning!" });
      showNotification({ type: "info", message: "Info!" });
    });

    expect(screen.getByTestId("notif-count")).toHaveTextContent("4");
  });

  it("dismissNotification removes a specific notification", () => {
    let showNotification;
    let dismissNotification;
    let id1;

    function TestComponent() {
      const {
        showNotification: showNotif,
        dismissNotification: dismissNotif,
        notifications,
      } = useNotifications();
      showNotification = showNotif;
      dismissNotification = dismissNotif;
      return <div data-testid="notif-count">{notifications.length}</div>;
    }

    renderWithProvider(<TestComponent />);

    act(() => {
      id1 = showNotification({ type: "success", message: "First" });
    });

    expect(screen.getByTestId("notif-count")).toHaveTextContent("1");

    act(() => {
      dismissNotification(id1);
    });

    expect(screen.getByTestId("notif-count")).toHaveTextContent("0");
  });

  it("dismissAllNotifications removes all notifications", () => {
    let showNotification;
    let dismissAllNotifications;
    let notifications;

    function TestComponent() {
      const {
        showNotification: showNotif,
        dismissAllNotifications: dismissAll,
        notifications: notifs,
      } = useNotifications();
      showNotification = showNotif;
      dismissAllNotifications = dismissAll;
      notifications = notifs;
      return <div data-testid="notif-count">{notifications.length}</div>;
    }

    renderWithProvider(<TestComponent />);

    showNotification({ type: "success", message: "First" });
    showNotification({ type: "error", message: "Second" });

    act(() => {
      dismissAllNotifications();
    });

    expect(screen.getByTestId("notif-count")).toHaveTextContent("0");
  });
});

describe("Toast Component", () => {
  it("renders success toast with icon and message", () => {
    render(
      <NotificationProvider>
        <Toast
          notification={{
            id: "1",
            type: "success",
            message: "Ticket created successfully!",
          }}
        />
      </NotificationProvider>,
    );

    const toast = screen.getByRole("alert");
    expect(toast).toBeInTheDocument();
    expect(toast).toHaveTextContent("Ticket created successfully!");
  });

  it("renders error toast", () => {
    render(
      <NotificationProvider>
        <Toast
          notification={{
            id: "2",
            type: "error",
            message: "Invalid email or password.",
          }}
        />
      </NotificationProvider>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Invalid email or password.",
    );
  });

  it("renders warning toast", () => {
    render(
      <NotificationProvider>
        <Toast
          notification={{
            id: "3",
            type: "warning",
            message: "Warning message",
          }}
        />
      </NotificationProvider>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Warning message");
  });

  it("renders info toast", () => {
    render(
      <NotificationProvider>
        <Toast
          notification={{ id: "4", type: "info", message: "Info message" }}
        />
      </NotificationProvider>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Info message");
  });
});

describe("ToastContainer Component", () => {
  it("renders nothing when no notifications", () => {
    render(
      <NotificationProvider>
        <ToastContainer />
      </NotificationProvider>,
    );

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("renders toasts when notifications exist", () => {
    let showNotification;

    function TestComponent() {
      const { showNotification: showNotif } = useNotifications();
      showNotification = showNotif;
      return <div>Test</div>;
    }

    render(
      <NotificationProvider>
        <TestComponent />
        <ToastContainer />
      </NotificationProvider>,
    );

    act(() => {
      showNotification({ type: "success", message: "Test toast message" });
    });

    expect(screen.getByRole("alert")).toHaveTextContent("Test toast message");
  });
});

describe("FlashMessage Component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("NOTIFICATION_TYPES exports all expected types", () => {
    expect(NOTIFICATION_TYPES.success).toBe("success");
    expect(NOTIFICATION_TYPES.error).toBe("error");
    expect(NOTIFICATION_TYPES.warning).toBe("warning");
    expect(NOTIFICATION_TYPES.info).toBe("info");
  });

  it("showNotification can be called from hook", () => {
    let showNotification;

    function TestComponent() {
      const { showNotification: showNotif } = useNotifications();
      showNotification = showNotif;
      return <div>Test</div>;
    }

    renderWithProvider(<TestComponent />);

    expect(typeof showNotification).toBe("function");
  });
});
