import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  redirect: vi.fn(),
  hashPassword: vi.fn(),
  verifyPassword: vi.fn(),
  createSession: vi.fn(),
  deleteSession: vi.fn(),
  createPendingUser: vi.fn(),
  getUserByEmail: vi.fn(),
  emailExists: vi.fn(),
  checkAuthRateLimit: vi.fn(),
  getRateLimitMessage: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect: mocks.redirect,
}));

vi.mock("@/lib/password", () => ({
  hashPassword: mocks.hashPassword,
  verifyPassword: mocks.verifyPassword,
}));

vi.mock("@/lib/auth", () => ({
  createSession: mocks.createSession,
  deleteSession: mocks.deleteSession,
}));

vi.mock("@/lib/users", () => ({
  createPendingUser: mocks.createPendingUser,
  getUserByEmail: mocks.getUserByEmail,
  emailExists: mocks.emailExists,
}));

vi.mock("@/lib/rate-limit", () => ({
  checkAuthRateLimit: mocks.checkAuthRateLimit,
  getRateLimitMessage: mocks.getRateLimitMessage,
}));

import { signIn, signUp } from "../../src/lib/actions/auth-actions.js";

function makeFormData(values = {}) {
  return {
    get(name) {
      return values[name] ?? null;
    },
  };
}

const credentials = {
  email: "  PERSON@EXAMPLE.COM ",
  password: "correct-password",
};

const approvedUser = {
  id: "42",
  email: "person@example.com",
  password_hash: "stored-password-hash",
  role: "user",
  account_status: "approved",
};

beforeEach(() => {
  vi.clearAllMocks();

  mocks.checkAuthRateLimit.mockResolvedValue({
    allowed: true,
    remaining: 4,
    retryAfter: 900,
  });

  mocks.getRateLimitMessage.mockReturnValue(
    "Too many attempts. Please try again in 15 minutes.",
  );
});

describe("signIn", () => {
  it("requires both email and password", async () => {
    const result = await signIn(
      null,
      makeFormData({ email: "person@example.com" }),
    );

    expect(result).toEqual({
      message: "Please enter your email and password.",
      type: "error",
    });
    expect(mocks.getUserByEmail).not.toHaveBeenCalled();
    expect(mocks.createSession).not.toHaveBeenCalled();
  });

  it("blocks sign-in when the rate limit is exceeded", async () => {
    mocks.checkAuthRateLimit.mockResolvedValueOnce({
      allowed: false,
      remaining: 0,
      retryAfter: 900,
    });

    const result = await signIn(null, makeFormData(credentials));

    expect(mocks.checkAuthRateLimit).toHaveBeenCalledWith(
      "signIn",
      "person@example.com",
    );

    expect(result).toEqual({
      message: "Too many attempts. Please try again in 15 minutes.",
      type: "error",
    });

    expect(mocks.getUserByEmail).not.toHaveBeenCalled();

    expect(mocks.verifyPassword).not.toHaveBeenCalled();

    expect(mocks.createSession).not.toHaveBeenCalled();
  });

  it("does not authenticate when rate limiting fails", async () => {
    mocks.checkAuthRateLimit.mockRejectedValueOnce(
      new Error("Database unavailable"),
    );

    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    try {
      const result = await signIn(null, makeFormData(credentials));

      expect(result).toEqual({
        message: "Unable to sign in right now. Please try again later.",
        type: "error",
      });

      expect(mocks.getUserByEmail).not.toHaveBeenCalled();

      expect(mocks.createSession).not.toHaveBeenCalled();
    } finally {
      consoleSpy.mockRestore();
    }
  });

  it("returns a generic error when the account does not exist", async () => {
    mocks.getUserByEmail.mockResolvedValue(null);

    const result = await signIn(null, makeFormData(credentials));

    expect(mocks.getUserByEmail).toHaveBeenCalledWith("person@example.com");
    expect(result).toEqual({
      message: "Invalid email or password.",
      type: "error",
    });
    expect(mocks.verifyPassword).not.toHaveBeenCalled();
    expect(mocks.createSession).not.toHaveBeenCalled();
  });

  it("does not create a session when the password is incorrect", async () => {
    mocks.getUserByEmail.mockResolvedValue(approvedUser);
    mocks.verifyPassword.mockResolvedValue(false);

    const result = await signIn(null, makeFormData(credentials));

    expect(mocks.verifyPassword).toHaveBeenCalledWith(
      credentials.password,
      approvedUser.password_hash,
    );
    expect(result).toEqual({
      message: "Invalid email or password.",
      type: "error",
    });
    expect(mocks.createSession).not.toHaveBeenCalled();
  });

  it.each(["pending", "rejected"])(
    "does not create a session for a %s account",
    async (accountStatus) => {
      mocks.getUserByEmail.mockResolvedValue({
        ...approvedUser,
        account_status: accountStatus,
      });
      mocks.verifyPassword.mockResolvedValue(true);

      const result = await signIn(null, makeFormData(credentials));

      expect(result).toEqual({
        message: "Your account is awaiting administrator approval.",
        type: "error",
      });
      expect(mocks.createSession).not.toHaveBeenCalled();
      expect(mocks.redirect).not.toHaveBeenCalled();
    },
  );

  it("creates a session and redirects an approved user to the dashboard", async () => {
    mocks.getUserByEmail.mockResolvedValue(approvedUser);
    mocks.verifyPassword.mockResolvedValue(true);
    mocks.createSession.mockResolvedValue(undefined);
    mocks.redirect.mockImplementation((path) => {
      throw new Error(`REDIRECT:${path}`);
    });

    await expect(signIn(null, makeFormData(credentials))).rejects.toThrow(
      "REDIRECT:/dashboard?flash=success&message=Signed%20in%20successfully.",
    );

    expect(mocks.createSession).toHaveBeenCalledWith(approvedUser.id);
    expect(mocks.redirect).toHaveBeenCalledWith(
      "/dashboard?flash=success&message=Signed%20in%20successfully.",
    );
  });

  describe("signUp rate limiting", () => {
    it("blocks registration when the rate limit is exceeded", async () => {
      mocks.checkAuthRateLimit.mockResolvedValueOnce({
        allowed: false,
        remaining: 0,
        retryAfter: 3600,
      });

      mocks.getRateLimitMessage.mockReturnValueOnce(
        "Too many attempts. Please try again in 60 minutes.",
      );

      const result = await signUp(
        null,
        makeFormData({
          name: "Test User",
          email: "PERSON@EXAMPLE.COM",
          password: "secure-password",
        }),
      );

      expect(mocks.checkAuthRateLimit).toHaveBeenCalledWith(
        "signUp",
        "person@example.com",
      );

      expect(result).toEqual({
        message: "Too many attempts. Please try again in 60 minutes.",
        type: "error",
        user: null,
      });

      expect(mocks.emailExists).not.toHaveBeenCalled();

      expect(mocks.hashPassword).not.toHaveBeenCalled();

      expect(mocks.createPendingUser).not.toHaveBeenCalled();
    });
  });
});
