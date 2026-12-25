import { renderHook, render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import KeyboardShortcutsHelp from "@/components/layout/KeyboardShortcutsHelp";
import {
  formatShortcut,
  useKeyboardShortcuts,
} from "@/lib/hooks/useKeyboardShortcuts";

const mockShortcuts = [
  { keys: ["g", "d"], description: "Go to Dashboard", href: "/dashboard" },
  { keys: ["g", "t"], description: "Go to My Tickets", href: "/tickets" },
  { keys: ["?"], description: "Show keyboard shortcuts", action: vi.fn() },
];

describe("KeyboardShortcutsHelp", () => {
  it("renders when isOpen is true", () => {
    render(
      <KeyboardShortcutsHelp
        isOpen={true}
        onClose={vi.fn()}
        shortcuts={mockShortcuts}
      />,
    );

    expect(
      screen.getByRole("dialog", { name: /Keyboard Shortcuts/i }),
    ).toBeInTheDocument();
  });

  it("does not render when isOpen is false", () => {
    render(
      <KeyboardShortcutsHelp
        isOpen={false}
        onClose={vi.fn()}
        shortcuts={mockShortcuts}
      />,
    );

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("displays shortcuts grouped by category", () => {
    render(
      <KeyboardShortcutsHelp
        isOpen={true}
        onClose={vi.fn()}
        shortcuts={mockShortcuts}
      />,
    );

    expect(screen.getByText("Navigation")).toBeInTheDocument();
    expect(screen.getByText("Actions")).toBeInTheDocument();
  });

  it("shows formatted shortcut keys", () => {
    render(
      <KeyboardShortcutsHelp
        isOpen={true}
        onClose={vi.fn()}
        shortcuts={mockShortcuts}
      />,
    );

    expect(screen.getByText("G + D")).toBeInTheDocument();
    expect(screen.getByText("G + T")).toBeInTheDocument();
    // There are multiple ? elements (in list and footer), check for at least one
    expect(screen.getAllByText("?").length).toBeGreaterThan(0);
  });

  it("shows hint about ? and / keys", () => {
    render(
      <KeyboardShortcutsHelp
        isOpen={true}
        onClose={vi.fn()}
        shortcuts={mockShortcuts}
      />,
    );

    // Text is split across elements, check for the hint text parts
    expect(screen.getByText(/Press/i)).toBeInTheDocument();
    expect(screen.getByText(/to open this help/i)).toBeInTheDocument();
  });

  it("has close button with proper aria-label", () => {
    render(
      <KeyboardShortcutsHelp
        isOpen={true}
        onClose={vi.fn()}
        shortcuts={mockShortcuts}
      />,
    );

    expect(
      screen.getByRole("button", { name: /Close shortcuts help/i }),
    ).toBeInTheDocument();
  });

  it("calls onClose when close button is clicked", async () => {
    const onClose = vi.fn();
    const user = (await import("@testing-library/user-event")).default.setup();
    render(
      <KeyboardShortcutsHelp
        isOpen={true}
        onClose={onClose}
        shortcuts={mockShortcuts}
      />,
    );

    await user.click(
      screen.getByRole("button", { name: /Close shortcuts help/i }),
    );

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("calls onClose when Escape is pressed", async () => {
    const onClose = vi.fn();
    render(
      <KeyboardShortcutsHelp
        isOpen={true}
        onClose={onClose}
        shortcuts={mockShortcuts}
      />,
    );

    // The component handles Escape key internally
    const dialog = screen.getByRole("dialog");
    const escapeEvent = new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true,
    });
    dialog.dispatchEvent(escapeEvent);

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("calls onClose when overlay is clicked", async () => {
    const onClose = vi.fn();
    const user = (await import("@testing-library/user-event")).default.setup();
    render(
      <KeyboardShortcutsHelp
        isOpen={true}
        onClose={onClose}
        shortcuts={mockShortcuts}
      />,
    );

    // The overlay is the element with role="dialog"
    const overlay = screen.getByRole("dialog");
    // Click on the overlay but outside the modal content
    // We can click at the corner of the overlay
    await user.click(overlay, { position: { x: 10, y: 10 } });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("does not call onClose when modal content is clicked", async () => {
    const onClose = vi.fn();
    const user = (await import("@testing-library/user-event")).default.setup();
    render(
      <KeyboardShortcutsHelp
        isOpen={true}
        onClose={onClose}
        shortcuts={mockShortcuts}
      />,
    );

    const modalContent = screen.getByText("Keyboard Shortcuts").closest("div");
    await user.click(modalContent);

    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("formatShortcut", () => {
  it("formats single key", () => {
    expect(formatShortcut(["?"])).toBe("?");
  });

  it("formats sequence keys with +", () => {
    expect(formatShortcut(["g", "d"])).toBe("G + D");
    expect(formatShortcut(["g", "t"])).toBe("G + T");
    expect(formatShortcut(["ctrl", "s"])).toBe("CTRL + S");
  });

  it("handles empty array", () => {
    expect(formatShortcut([])).toBe("");
  });
});
describe("role-specific shortcuts", () => {
  it.each([
    ["user", { gd: "/dashboard", gt: "/tickets", gn: "/tickets/new" }],
    ["agent", { gd: "/dashboard", gt: "/assigned-tickets" }],
    [
      "admin",
      {
        gd: "/dashboard",
        ga: "/admin/tickets",
        gu: "/admin/users",
        gr: "/admin/reports",
      },
    ],
    [undefined, {}],
  ])("uses only the allowed destinations for %s", (role, expected) => {
    const { result } = renderHook(() => useKeyboardShortcuts(vi.fn(), role));
    const links = result.current.filter((item) => item.href);
    expect(
      Object.fromEntries(links.map((item) => [item.keys.join(""), item.href])),
    ).toEqual(expected);
  });
});
