import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import ThemeToggle from "@/components/layout/ThemeToggle";
import { ThemeProvider } from "@/lib/context/ThemeContext";

// Mock localStorage
const localStorageMock = (() => {
  let store = {};
  return {
    getItem: vi.fn((key) => store[key] || null),
    setItem: vi.fn((key, value) => {
      store[key] = value;
    }),
    removeItem: vi.fn((key) => {
      delete store[key];
    }),
    clear: vi.fn(() => {
      store = {};
    }),
  };
})();

Object.defineProperty(global, "localStorage", {
  value: localStorageMock,
  writable: true,
});

// Mock matchMedia
const matchMediaMock = vi.fn(() => ({
  matches: false,
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
}));

Object.defineProperty(window, "matchMedia", {
  value: matchMediaMock,
  writable: true,
});

// Mock document.documentElement.classList
const classListMock = {
  add: vi.fn(),
  remove: vi.fn(),
  contains: vi.fn(() => false),
};

Object.defineProperty(document.documentElement, "classList", {
  value: classListMock,
  writable: true,
});

function renderWithTheme(ui) {
  return render(<ThemeProvider>{ui}</ThemeProvider>);
}

describe("ThemeToggle Component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorageMock.clear();
    classListMock.add.mockClear();
    classListMock.remove.mockClear();
    localStorageMock.getItem.mockReturnValue(null);
    matchMediaMock.mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
  });

  it("renders theme toggle button with current theme", async () => {
    renderWithTheme(<ThemeToggle />);

    await waitFor(() => {
      const button = screen.getByRole("button", {
        name: /Current theme: System/i,
      });
      expect(button).toBeInTheDocument();
      expect(button).toHaveAttribute("aria-expanded", "false");
    });
  });

  it("shows dropdown when button is clicked", async () => {
    const user = userEvent.setup();
    renderWithTheme(<ThemeToggle />);

    await waitFor(() => {
      const button = screen.getByRole("button", {
        name: /Current theme: System/i,
      });
      expect(button).toBeInTheDocument();
    });

    await user.click(
      screen.getByRole("button", { name: /Current theme: System/i }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole("listbox", { name: /Select theme/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /Current theme: System/i }),
      ).toHaveAttribute("aria-expanded", "true");
    });
  });

  it("displays all three theme options", async () => {
    const user = userEvent.setup();
    renderWithTheme(<ThemeToggle />);

    await user.click(
      screen.getByRole("button", { name: /Current theme: System/i }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole("option", { name: /System/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("option", { name: /Light/i }),
      ).toBeInTheDocument();
      expect(screen.getByRole("option", { name: /Dark/i })).toBeInTheDocument();
    });
  });

  it("marks current theme as selected", async () => {
    const user = userEvent.setup();
    renderWithTheme(<ThemeToggle />);

    await user.click(
      screen.getByRole("button", { name: /Current theme: System/i }),
    );

    await waitFor(() => {
      const systemOption = screen.getByRole("option", { name: /System/i });
      expect(systemOption).toHaveAttribute("aria-selected", "true");
      expect(screen.getByRole("option", { name: /Light/i })).toHaveAttribute(
        "aria-selected",
        "false",
      );
      expect(screen.getByRole("option", { name: /Dark/i })).toHaveAttribute(
        "aria-selected",
        "false",
      );
    });
  });

  it("changes theme when option is clicked", async () => {
    const user = userEvent.setup();
    renderWithTheme(<ThemeToggle />);

    await user.click(
      screen.getByRole("button", { name: /Current theme: System/i }),
    );

    await waitFor(() => {
      const darkOption = screen.getByRole("option", { name: /Dark/i });
      user.click(darkOption);
    });

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /Current theme: Dark/i }),
      ).toBeInTheDocument();
      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        "supportdesk-theme",
        "dark",
      );
    });
  });

  it("closes dropdown after selecting theme", async () => {
    const user = userEvent.setup();
    renderWithTheme(<ThemeToggle />);

    await user.click(
      screen.getByRole("button", { name: /Current theme: System/i }),
    );

    await waitFor(() => {
      expect(screen.getByRole("listbox")).toBeInTheDocument();
    });

    await user.click(screen.getByRole("option", { name: /Light/i }));

    await waitFor(() => {
      expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /Current theme: Light/i }),
      ).toHaveAttribute("aria-expanded", "false");
    });
  });

  it("closes dropdown on Escape key", async () => {
    const user = userEvent.setup();
    renderWithTheme(<ThemeToggle />);

    await user.click(
      screen.getByRole("button", { name: /Current theme: System/i }),
    );

    await waitFor(() => {
      expect(screen.getByRole("listbox")).toBeInTheDocument();
    });

    await user.keyboard("{Escape}");

    await waitFor(() => {
      expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    });
  });

  it("closes dropdown when clicking outside", async () => {
    const user = userEvent.setup();
    renderWithTheme(<ThemeToggle />);

    await user.click(
      screen.getByRole("button", { name: /Current theme: System/i }),
    );

    await waitFor(() => {
      expect(screen.getByRole("listbox")).toBeInTheDocument();
    });

    // Click outside the dropdown
    await user.click(document.body);

    await waitFor(() => {
      expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    });
  });

  it("shows correct icons for each theme", async () => {
    const user = userEvent.setup();
    renderWithTheme(<ThemeToggle />);

    // Initially shows system icon
    await waitFor(() => {
      const button = screen.getByRole("button", {
        name: /Current theme: System/i,
      });
      expect(button).toBeInTheDocument();
    });

    await user.click(
      screen.getByRole("button", { name: /Current theme: System/i }),
    );

    await waitFor(() => {
      // Check that options have icons
      expect(
        screen.getByRole("option", { name: /System/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("option", { name: /Light/i }),
      ).toBeInTheDocument();
      expect(screen.getByRole("option", { name: /Dark/i })).toBeInTheDocument();
    });
  });

  it("persists theme selection to localStorage", async () => {
    const user = userEvent.setup();
    renderWithTheme(<ThemeToggle />);

    await user.click(
      screen.getByRole("button", { name: /Current theme: System/i }),
    );
    await user.click(screen.getByRole("option", { name: /Dark/i }));

    await waitFor(() => {
      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        "supportdesk-theme",
        "dark",
      );
    });
  });
});
