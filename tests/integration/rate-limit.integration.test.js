import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { createHmac, randomUUID } from "node:crypto";

// =========================================
// MOCK NEXT.JS REQUEST HEADERS
// =========================================

const mocks = vi.hoisted(() => ({
  headers: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: mocks.headers,
}));

import pool from "@/lib/db";

import {
  AUTH_RATE_LIMITS,
  consumeRateLimit,
  checkAuthRateLimit,
  getRateLimitMessage,
} from "@/lib/rate-limit";

// =========================================
// TEST CONFIGURATION
// =========================================

const EXPECTED_DATABASE_NAME = "supportdesk_test";

const createdKeys = new Set();

let databaseVerified = false;

const originalIpHeader = process.env.TRUSTED_CLIENT_IP_HEADER;

// =========================================
// TEST HELPERS
// =========================================

function registerKey(key) {
  createdKeys.add(key);
  return key;
}

function createKey() {
  return registerKey(`vitest:${randomUUID()}`);
}

function createEmail() {
  const email = `vitest-${randomUUID()}@example.test`;

  registerKey(`signIn:email:${email}`);
  registerKey(`signUp:email:${email}`);

  return email;
}

function hashKey(key) {
  return createHmac("sha256", process.env.RATE_LIMIT_SECRET)
    .update(key)
    .digest("hex");
}

async function consume(key, limit = 3, windowSeconds = 900) {
  registerKey(key);

  return consumeRateLimit({
    key,
    limit,
    windowSeconds,
  });
}

async function getCounter(key) {
  const result = await pool.query(
    `
      SELECT attempts, expires_at
      FROM public.auth_rate_limits
      WHERE key_hash = $1
    `,
    [hashKey(key)],
  );

  return result.rows[0] ?? null;
}

async function expireCounter(key) {
  await pool.query(
    `
      UPDATE public.auth_rate_limits
      SET expires_at =
        CURRENT_TIMESTAMP - INTERVAL '1 second'
      WHERE key_hash = $1
    `,
    [hashKey(key)],
  );
}

// =========================================
// DATABASE SAFETY
// =========================================

beforeAll(async () => {
  if (process.env.DB_TEST_NAME !== EXPECTED_DATABASE_NAME) {
    throw new Error("Unsafe integration test database.");
  }

  if (!process.env.RATE_LIMIT_SECRET) {
    throw new Error("Missing RATE_LIMIT_SECRET.");
  }

  const result = await pool.query("SELECT current_database() AS name");

  if (result.rows[0]?.name !== EXPECTED_DATABASE_NAME) {
    throw new Error("Connected to the wrong database.");
  }

  databaseVerified = true;
});

// =========================================
// TEST ISOLATION
// =========================================

beforeEach(() => {
  delete process.env.TRUSTED_CLIENT_IP_HEADER;

  mocks.headers.mockReset();

  mocks.headers.mockResolvedValue(new Headers());
});

afterEach(async () => {
  if (originalIpHeader === undefined) {
    delete process.env.TRUSTED_CLIENT_IP_HEADER;
  } else {
    process.env.TRUSTED_CLIENT_IP_HEADER = originalIpHeader;
  }

  if (!databaseVerified || createdKeys.size === 0) {
    return;
  }

  const hashes = [...createdKeys].map(hashKey);

  await pool.query(
    `
      DELETE FROM public.auth_rate_limits
      WHERE key_hash = ANY($1::text[])
    `,
    [hashes],
  );

  createdKeys.clear();
});

afterAll(async () => {
  await pool.end();
});

// =========================================
// COUNTER BEHAVIOR
// =========================================

describe("PostgreSQL rate limiting: counters", () => {
  it("creates a counter on the first request", async () => {
    const key = createKey();

    const result = await consume(key);

    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(2);
    expect(result.retryAfter).toBeGreaterThan(0);
    expect(result.retryAfter).toBeLessThanOrEqual(900);

    const counter = await getCounter(key);

    expect(counter.attempts).toBe(1);
  });

  it("allows requests up to the configured limit", async () => {
    const key = createKey();

    for (let attempt = 1; attempt <= 3; attempt++) {
      const result = await consume(key);

      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(3 - attempt);
    }

    const counter = await getCounter(key);

    expect(counter.attempts).toBe(3);
  });

  it("blocks requests exceeding the limit", async () => {
    const key = createKey();

    for (let attempt = 0; attempt < 3; attempt++) {
      await consume(key);
    }

    const result = await consume(key);

    expect(result.allowed).toBe(false);
    expect(result.remaining).toBe(0);
    expect(result.retryAfter).toBeGreaterThan(0);

    const counter = await getCounter(key);

    expect(counter.attempts).toBe(4);
  });

  it("resets an expired counter", async () => {
    const key = createKey();

    for (let attempt = 0; attempt < 4; attempt++) {
      await consume(key);
    }

    await expireCounter(key);

    const result = await consume(key);

    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(2);

    const counter = await getCounter(key);

    expect(counter.attempts).toBe(1);

    expect(new Date(counter.expires_at).getTime()).toBeGreaterThan(Date.now());
  });

  it("does not extend expiration when requests are blocked", async () => {
    const key = createKey();

    await consume(key, 1);

    const original = await getCounter(key);

    await consume(key, 1);
    await consume(key, 1);
    await consume(key, 1);

    const updated = await getCounter(key);

    expect(updated.expires_at).toEqual(original.expires_at);
  });

  it("caps the counter instead of increasing indefinitely", async () => {
    const key = createKey();

    for (let attempt = 0; attempt < 10; attempt++) {
      await consume(key, 3);
    }

    const counter = await getCounter(key);

    expect(counter.attempts).toBe(4);
  });

  it("maintains independent counters for different keys", async () => {
    const firstKey = createKey();
    const secondKey = createKey();

    await consume(firstKey, 1);

    const blocked = await consume(firstKey, 1);
    const allowed = await consume(secondKey, 1);

    expect(blocked.allowed).toBe(false);
    expect(allowed.allowed).toBe(true);
  });
});

// =========================================
// CONCURRENT REQUESTS
// =========================================

describe("PostgreSQL rate limiting: concurrency", () => {
  it("allows exactly the configured number of concurrent requests", async () => {
    const key = createKey();

    const results = await Promise.all(
      Array.from({ length: 20 }, () => consume(key, 5)),
    );

    const allowed = results.filter((result) => result.allowed);

    const blocked = results.filter((result) => !result.allowed);

    expect(allowed).toHaveLength(5);
    expect(blocked).toHaveLength(15);

    const counter = await getCounter(key);

    expect(counter.attempts).toBe(6);
  });
});

// =========================================
// AUTHENTICATION RATE LIMITS
// =========================================

describe("PostgreSQL rate limiting: authentication", () => {
  it("enforces the sign-in email limit", async () => {
    const email = createEmail();

    const limit = AUTH_RATE_LIMITS.signIn.email.limit;

    for (let attempt = 0; attempt < limit; attempt++) {
      const result = await checkAuthRateLimit("signIn", email);

      expect(result.allowed).toBe(true);
    }

    const blocked = await checkAuthRateLimit("signIn", email);

    expect(blocked.allowed).toBe(false);
  });

  it("enforces the sign-up email limit", async () => {
    const email = createEmail();

    const limit = AUTH_RATE_LIMITS.signUp.email.limit;

    for (let attempt = 0; attempt < limit; attempt++) {
      const result = await checkAuthRateLimit("signUp", email);

      expect(result.allowed).toBe(true);
    }

    const blocked = await checkAuthRateLimit("signUp", email);

    expect(blocked.allowed).toBe(false);
  });

  it("normalizes email addresses before counting attempts", async () => {
    const email = createEmail();

    await checkAuthRateLimit("signIn", email.toUpperCase());

    await checkAuthRateLimit("signIn", `  ${email}  `);

    const counter = await getCounter(`signIn:email:${email}`);

    expect(counter.attempts).toBe(2);
  });

  it("maintains separate sign-in and sign-up counters", async () => {
    const email = createEmail();

    const limit = AUTH_RATE_LIMITS.signIn.email.limit;

    for (let attempt = 0; attempt < limit; attempt++) {
      await checkAuthRateLimit("signIn", email);
    }

    const signInResult = await checkAuthRateLimit("signIn", email);

    const signUpResult = await checkAuthRateLimit("signUp", email);

    expect(signInResult.allowed).toBe(false);
    expect(signUpResult.allowed).toBe(true);
  });

  it("does not block unrelated email addresses", async () => {
    const firstEmail = createEmail();
    const secondEmail = createEmail();

    const limit = AUTH_RATE_LIMITS.signIn.email.limit;

    for (let attempt = 0; attempt < limit; attempt++) {
      await checkAuthRateLimit("signIn", firstEmail);
    }

    const blocked = await checkAuthRateLimit("signIn", firstEmail);

    const allowed = await checkAuthRateLimit("signIn", secondEmail);

    expect(blocked.allowed).toBe(false);
    expect(allowed.allowed).toBe(true);
  });
});

// =========================================
// TRUSTED IP RATE LIMITS
// =========================================

describe("PostgreSQL rate limiting: IP addresses", () => {
  it("enforces the trusted IP limit across different emails", async () => {
    const ip = "2001:db8::" + randomUUID().slice(0, 4);

    process.env.TRUSTED_CLIENT_IP_HEADER = "x-test-client-ip";

    mocks.headers.mockResolvedValue(
      new Headers({
        "x-test-client-ip": ip,
      }),
    );

    registerKey(`signIn:ip:${ip}`);

    const limit = AUTH_RATE_LIMITS.signIn.ip.limit;

    for (let attempt = 0; attempt < limit; attempt++) {
      const result = await checkAuthRateLimit("signIn", createEmail());

      expect(result.allowed).toBe(true);
    }

    const blockedEmail = createEmail();

    const blocked = await checkAuthRateLimit("signIn", blockedEmail);

    expect(blocked.allowed).toBe(false);

    // A blocked IP must not consume the email counter.
    const emailCounter = await getCounter(`signIn:email:${blockedEmail}`);

    expect(emailCounter).toBeNull();
  });

  it("ignores an unconfigured forwarded IP header", async () => {
    const email = createEmail();
    const ip = "192.0.2.10";

    mocks.headers.mockResolvedValue(
      new Headers({
        "x-forwarded-for": ip,
      }),
    );

    const result = await checkAuthRateLimit("signIn", email);

    expect(result.allowed).toBe(true);
    expect(mocks.headers).not.toHaveBeenCalled();
  });

  it("rejects malformed trusted IP values", async () => {
    const email = createEmail();

    process.env.TRUSTED_CLIENT_IP_HEADER = "x-test-client-ip";

    mocks.headers.mockResolvedValue(
      new Headers({
        "x-test-client-ip": "192.0.2.10, 192.0.2.20",
      }),
    );

    const result = await checkAuthRateLimit("signIn", email);

    // Email limiting should continue to work.
    expect(result.allowed).toBe(true);

    const counter = await getCounter(`signIn:email:${email}`);

    expect(counter.attempts).toBe(1);
  });
});

// =========================================
// VALIDATION AND ERROR MESSAGES
// =========================================

describe("PostgreSQL rate limiting: validation", () => {
  it("rejects invalid rate limit configuration", async () => {
    await expect(
      consumeRateLimit({
        key: createKey(),
        limit: 0,
        windowSeconds: 900,
      }),
    ).rejects.toThrow("Invalid rate limit configuration.");
  });

  it("rejects unsupported authentication operations", async () => {
    await expect(
      checkAuthRateLimit("unsupported", createEmail()),
    ).rejects.toThrow("Invalid authentication operation.");
  });

  it("formats retry messages correctly", () => {
    expect(getRateLimitMessage(30)).toBe(
      "Too many attempts. Please try again in 1 minute.",
    );

    expect(getRateLimitMessage(900)).toBe(
      "Too many attempts. Please try again in 15 minutes.",
    );
  });
});
