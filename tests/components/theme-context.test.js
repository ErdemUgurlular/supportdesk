import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  getThemeLabel,
  getThemeIcon,
  ThemeProvider,
  useTheme,
} from "@/lib/context/ThemeContext";
import { render, waitFor, act } from "@testing-library/react";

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
      Object.keys(store).forEach((k) => delete store[k]);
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

describe("ThemeContext - Exported Utility Functions", () => {
  describe("getThemeLabel", () => {
    it("returns correct labels for valid themes", () => {
      expect(getThemeLabel("system")).toBe("System");
      expect(getThemeLabel("light")).toBe("Light");
      expect(getThemeLabel("dark")).toBe("Dark");
    });

    it("returns the theme value for unknown themes", () => {
      expect(getThemeLabel("unknown")).toBe("unknown");
    });
  });

  describe("getThemeIcon", () => {
    it("returns SVG elements for all valid themes", () => {
      const systemIcon = getThemeIcon("system");
      const lightIcon = getThemeIcon("light");
      const darkIcon = getThemeIcon("dark");

      expect(systemIcon).toBeDefined();
      expect(lightIcon).toBeDefined();
      expect(darkIcon).toBeDefined();
      expect(systemIcon.type).toBe("svg");
      expect(lightIcon.type).toBe("svg");
      expect(darkIcon.type).toBe("svg");
    });

    it("returns system icon for unknown themes", () => {
      const unknownIcon = getThemeIcon("unknown");
      expect(unknownIcon).toBeDefined();
      expect(unknownIcon.type).toBe("svg");
    });
  });
});

describe("ThemeProvider", () => {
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

  it("provides theme context to children", () => {
    let capturedContext = null;
    function TestComponent() {
      const context = useTheme();
      capturedContext = context;
      return null;
    }

    renderWithTheme(<TestComponent />);

    expect(capturedContext).toBeDefined();
    expect(capturedContext.theme).toBeDefined();
    expect(typeof capturedContext.setTheme).toBe("function");
    expect(typeof capturedContext.toggleTheme).toBe("function");
  });

  it("initializes with 'system' theme before mount", () => {
    let capturedTheme = null;
    function TestComponent() {
      const { theme } = useTheme();
      capturedTheme = theme;
      return null;
    }

    renderWithTheme(<TestComponent />);

    expect(capturedTheme).toBe("system");
  });

  it("applies theme from localStorage on mount", async () => {
    localStorageMock.getItem.mockReturnValue("dark");

    let capturedTheme = null;
    function TestComponent() {
      const { theme } = useTheme();
      capturedTheme = theme;
      return null;
    }

    renderWithTheme(<TestComponent />);

    await waitFor(() => {
      expect(capturedTheme).toBe("dark");
    });

    expect(localStorageMock.getItem).toHaveBeenCalledWith("supportdesk-theme");
    expect(classListMock.add).toHaveBeenCalledWith("dark");
  });

  it("setTheme updates theme and localStorage", async () => {
    let capturedTheme = null;
    let capturedSetTheme = null;
    function TestComponent() {
      const { theme, setTheme } = useTheme();
      capturedTheme = theme;
      capturedSetTheme = setTheme;
      return null;
    }

    renderWithTheme(<TestComponent />);

    await waitFor(() => {
      expect(capturedTheme).toBeDefined();
    });

    act(() => {
      capturedSetTheme("dark");
    });

    await waitFor(() => {
      expect(capturedTheme).toBe("dark");
    });

    expect(localStorageMock.setItem).toHaveBeenCalledWith(
      "supportdesk-theme",
      "dark",
    );
  });

  it("toggleTheme cycles through themes", async () => {
    let capturedTheme = null;
    let capturedToggleTheme = null;
    function TestComponent() {
      const { theme, toggleTheme } = useTheme();
      capturedTheme = theme;
      capturedToggleTheme = toggleTheme;
      return null;
    }

    renderWithTheme(<TestComponent />);

    await waitFor(() => {
      expect(capturedTheme).toBe("system");
    });

    act(() => {
      capturedToggleTheme();
    });

    await waitFor(() => {
      expect(capturedTheme).toBe("light");
    });

    act(() => {
      capturedToggleTheme();
    });

    await waitFor(() => {
      expect(capturedTheme).toBe("dark");
    });

    act(() => {
      capturedToggleTheme();
    });

    await waitFor(() => {
      expect(capturedTheme).toBe("system");
    });
  });

  it("ignores invalid theme values in setTheme", async () => {
    let capturedTheme = null;
    let capturedSetTheme = null;
    function TestComponent() {
      const { theme, setTheme } = useTheme();
      capturedTheme = theme;
      capturedSetTheme = setTheme;
      return null;
    }

    renderWithTheme(<TestComponent />);

    await waitFor(() => {
      expect(capturedTheme).toBe("system");
    });

    act(() => {
      capturedSetTheme("invalid");
    });

    await waitFor(() => {
      expect(capturedTheme).toBe("system");
    });
  });

  it("throws error when useTheme is used outside provider", () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    function TestComponent() {
      useTheme();
      return null;
    }

    expect(() => render(<TestComponent />)).toThrow(
      "useTheme must be used within a ThemeProvider",
    );

    consoleError.mockRestore();
  });
});
