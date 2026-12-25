import { beforeEach, describe, expect, it, vi } from "vitest";
import { SignJWT } from "jose";

const mocks = vi.hoisted(() => ({
  query: vi.fn(),
  cookies: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  default: {
    query: mocks.query,
  },
}));

vi.mock("next/headers", () => ({
  cookies: mocks.cookies,
}));

import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  deleteSession,
  getCurrentUser,
  hashRefreshToken,
  signAccessToken,
} from "../../src/lib/auth.js";

const TEST_SESSION_SECRET =
  "vitest-session-secret-that-is-at-least-32-characters";

function createCookieStore(values = {}) {
  return {
    get: vi.fn((name) =>
      Object.prototype.hasOwnProperty.call(values, name)
        ? { value: values[name] }
        : undefined,
    ),
    set: vi.fn(),
    delete: vi.fn(),
  };
}

const approvedUserRow = {
  id: "42",
  full_name: "Test User",
  email: "test@example.com",
  role: "user",
  account_status: "approved",
};

let cookieStore;

beforeEach(() => {
  vi.clearAllMocks();
  process.env.SESSION_SECRET = TEST_SESSION_SECRET;
  cookieStore = createCookieStore();
  mocks.cookies.mockResolvedValue(cookieStore);
});

describe("session token utilities", () => {
  it("hashes refresh tokens deterministically", () => {
    const token = "example-refresh-token";

    expect(hashRefreshToken(token)).toBe(hashRefreshToken(token));
    expect(hashRefreshToken(token)).not.toBe(token);
    expect(hashRefreshToken(token)).toMatch(/^[a-f0-9]{64}$/);
  });
});

describe("getCurrentUser", () => {
  it("returns the user for a valid access token and active approved session", async () => {
    const accessToken = await signAccessToken("42", "session-123");
    cookieStore = createCookieStore({ [ACCESS_COOKIE]: accessToken });
    mocks.cookies.mockResolvedValue(cookieStore);
    mocks.query.mockResolvedValue({ rows: [approvedUserRow] });

    const user = await getCurrentUser();

    expect(user).toEqual({
      id: "42",
      name: "Test User",
      email: "test@example.com",
      role: "user",
      account_status: "approved",
    });
    expect(mocks.query).toHaveBeenCalledOnce();
    expect(mocks.query.mock.calls[0][1]).toEqual(["session-123", "42"]);
  });

  it("requires a non-revoked session within both expiry limits and an approved account", async () => {
    const accessToken = await signAccessToken("42", "session-123");
    cookieStore = createCookieStore({ [ACCESS_COOKIE]: accessToken });
    mocks.cookies.mockResolvedValue(cookieStore);
    mocks.query.mockResolvedValue({ rows: [] });

    const user = await getCurrentUser();
    const [query] = mocks.query.mock.calls[0];

    expect(user).toBeNull();
    expect(query).toContain("s.revoked_at IS NULL");
    expect(query).toContain("s.expires_at > CURRENT_TIMESTAMP");
    expect(query).toContain("s.absolute_expires_at > CURRENT_TIMESTAMP");
    expect(query).toContain("u.account_status = 'approved'");
  });

  it("checks the refresh-token session when no access token is present", async () => {
    const refreshToken = "valid-refresh-token";
    cookieStore = createCookieStore({ [REFRESH_COOKIE]: refreshToken });
    mocks.cookies.mockResolvedValue(cookieStore);
    mocks.query.mockResolvedValue({ rows: [approvedUserRow] });

    const user = await getCurrentUser();

    expect(user?.id).toBe("42");
    expect(mocks.query).toHaveBeenCalledOnce();
    expect(mocks.query.mock.calls[0][1]).toEqual([
      hashRefreshToken(refreshToken),
    ]);
    expect(mocks.query.mock.calls[0][0]).toContain(
      "s.absolute_expires_at > CURRENT_TIMESTAMP",
    );
  });

  it("falls back to the refresh token when the access JWT has expired", async () => {
    const refreshToken = "refresh-after-access-expiry";
    // Import secret as CryptoKey for jose v6
    const secretKey = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(TEST_SESSION_SECRET),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign", "verify"],
    );
    const expiredAccessToken = await new SignJWT({ sid: "expired-session" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("42")
      .setIssuedAt()
      .setExpirationTime(Math.floor(Date.now() / 1000) - 60)
      .sign(secretKey);

    cookieStore = createCookieStore({
      [ACCESS_COOKIE]: expiredAccessToken,
      [REFRESH_COOKIE]: refreshToken,
    });
    mocks.cookies.mockResolvedValue(cookieStore);
    mocks.query.mockResolvedValue({ rows: [approvedUserRow] });

    const user = await getCurrentUser();

    expect(user?.id).toBe("42");
    expect(mocks.query).toHaveBeenCalledOnce();
    expect(mocks.query.mock.calls[0][1]).toEqual([
      hashRefreshToken(refreshToken),
    ]);
  });

  it("returns null when the refresh-token session is revoked or expired", async () => {
    const refreshToken = "inactive-refresh-token";
    cookieStore = createCookieStore({ [REFRESH_COOKIE]: refreshToken });
    mocks.cookies.mockResolvedValue(cookieStore);
    mocks.query.mockResolvedValue({ rows: [] });

    const user = await getCurrentUser();

    expect(user).toBeNull();
    expect(mocks.query.mock.calls[0][0]).toContain("s.revoked_at IS NULL");
    expect(mocks.query.mock.calls[0][0]).toContain(
      "s.expires_at > CURRENT_TIMESTAMP",
    );
    expect(mocks.query.mock.calls[0][0]).toContain(
      "s.absolute_expires_at > CURRENT_TIMESTAMP",
    );
  });
});

describe("deleteSession", () => {
  it("revokes the refresh-token session and clears both auth cookies", async () => {
    const refreshToken = "refresh-token-to-revoke";
    cookieStore = createCookieStore({ [REFRESH_COOKIE]: refreshToken });
    mocks.cookies.mockResolvedValue(cookieStore);
    mocks.query.mockResolvedValue({ rows: [] });

    await deleteSession();

    const [query, values] = mocks.query.mock.calls[0];

    expect(query).toContain("UPDATE public.user_sessions");
    expect(query).toContain("SET revoked_at = CURRENT_TIMESTAMP");
    expect(query).toContain("WHERE refresh_token_hash = $1");
    expect(query).toContain("AND revoked_at IS NULL");
    expect(values).toEqual([hashRefreshToken(refreshToken)]);
    expect(cookieStore.delete).toHaveBeenCalledWith(ACCESS_COOKIE);
    expect(cookieStore.delete).toHaveBeenCalledWith(REFRESH_COOKIE);
  });

  it("uses the access token as a fallback when the refresh cookie is absent", async () => {
    const accessToken = await signAccessToken("42", "session-fallback");
    cookieStore = createCookieStore({ [ACCESS_COOKIE]: accessToken });
    mocks.cookies.mockResolvedValue(cookieStore);
    mocks.query.mockResolvedValue({ rows: [] });

    await deleteSession();

    const [query, values] = mocks.query.mock.calls[0];

    expect(query).toContain("UPDATE public.user_sessions");
    expect(query).toContain("WHERE id = $1");
    expect(query).toContain("AND revoked_at IS NULL");
    expect(values).toEqual(["session-fallback"]);
    expect(cookieStore.delete).toHaveBeenCalledWith(ACCESS_COOKIE);
    expect(cookieStore.delete).toHaveBeenCalledWith(REFRESH_COOKIE);
  });
});
