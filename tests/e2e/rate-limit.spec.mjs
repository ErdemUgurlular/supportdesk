import { test, expect } from "@playwright/test";

import pg from "pg";
import bcrypt from "bcryptjs";

import { createHmac, randomUUID } from "node:crypto";

// =========================================
// TEST CONFIGURATION
// =========================================

const SIGN_IN_LIMIT = 5;
const SIGN_UP_LIMIT = 3;

const password = `E2e-${randomUUID()}`;

const createdEmails = new Set();

let pool;

// =========================================
// TEST HELPERS
// =========================================

function createEmail() {
  const email = `rate-limit-${randomUUID()}@example.test`;

  createdEmails.add(email);

  return email;
}

function hashKey(key) {
  return createHmac("sha256", process.env.RATE_LIMIT_SECRET)
    .update(key)
    .digest("hex");
}

async function createApprovedUser() {
  const email = createEmail();

  const passwordHash = await bcrypt.hash(password, 12);

  await pool.query(
    `
      INSERT INTO public.users (
        full_name,
        email,
        password_hash,
        role,
        account_status
      )
      VALUES ($1, $2, $3, 'user', 'approved')
    `,
    ["Rate Limit E2E User", email, passwordHash],
  );

  return email;
}

async function expireCounter(operation, email) {
  const result = await pool.query(
    `
      UPDATE public.auth_rate_limits
      SET expires_at =
        CURRENT_TIMESTAMP - INTERVAL '1 second'
      WHERE key_hash = $1
    `,
    [hashKey(`${operation}:email:${email}`)],
  );

  expect(result.rowCount).toBe(1);
}

async function getCounter(operation, email) {
  const result = await pool.query(
    `
      SELECT attempts
      FROM public.auth_rate_limits
      WHERE key_hash = $1
    `,
    [hashKey(`${operation}:email:${email}`)],
  );

  return result.rows[0] ?? null;
}

// =========================================
// DATABASE SETUP
// =========================================

test.beforeAll(async () => {
  if (process.env.DB_TEST_NAME !== "supportdesk_test") {
    throw new Error("Unsafe E2E database.");
  }

  if (!process.env.RATE_LIMIT_SECRET) {
    throw new Error("Missing RATE_LIMIT_SECRET.");
  }

  if (process.env.TRUSTED_CLIENT_IP_HEADER) {
    throw new Error("Disable IP limiting for local email-based E2E tests.");
  }

  const candidate = new pg.Pool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_TEST_NAME,
  });

  try {
    const result = await candidate.query("SELECT current_database() AS name");

    if (result.rows[0]?.name !== "supportdesk_test") {
      throw new Error("Wrong E2E database.");
    }
  } catch (error) {
    await candidate.end();
    throw error;
  }

  pool = candidate;
});

// =========================================
// FIXTURE CLEANUP
// =========================================

test.afterEach(async () => {
  if (!pool || createdEmails.size === 0) {
    return;
  }

  const emails = [...createdEmails];

  const hashes = emails.flatMap((email) => [
    hashKey(`signIn:email:${email}`),
    hashKey(`signUp:email:${email}`),
  ]);

  await pool.query(
    `
      DELETE FROM public.auth_rate_limits
      WHERE key_hash = ANY($1::text[])
    `,
    [hashes],
  );

  await pool.query(
    `
      DELETE FROM public.users
      WHERE email = ANY($1::text[])
    `,
    [emails],
  );

  createdEmails.clear();
});

test.afterAll(async () => {
  if (pool) {
    await pool.end();
  }
});

// =========================================
// BROWSER FORM HELPERS
// =========================================

async function submitLogin(page, email, submittedPassword) {
  // Reload the form so previous response messages
  // cannot satisfy assertions for a new submission.
  await page.goto("/login");

  await page.getByLabel("Email Address").fill(email);

  await page.getByLabel("Password", { exact: true }).fill(submittedPassword);

  await page
    .getByRole("button", {
      name: "Sign In",
      exact: true,
    })
    .click();
}

async function submitRegistration(page, email) {
  await page.goto("/sign-up");

  await page.getByLabel("Full Name").fill("Rate Limit E2E User");

  await page.getByLabel("Email Address").fill(email);

  await page.getByLabel("Password", { exact: true }).fill(password);

  await page
    .getByRole("button", {
      name: "Create Account",
      exact: true,
    })
    .click();
}

async function exhaustSignInLimit(page, email) {
  for (let attempt = 0; attempt < SIGN_IN_LIMIT; attempt++) {
    await submitLogin(page, email, "incorrect-password");

    await expect(
      page.getByText("Invalid email or password.", { exact: true }),
    ).toBeVisible();
  }
}

// =========================================
// SIGN-IN RATE LIMITING
// =========================================

test.describe("Authentication rate limiting: sign in", () => {
  test("blocks sign-in after five incorrect passwords", async ({ page }) => {
    const email = await createApprovedUser();

    await exhaustSignInLimit(page, email);

    await submitLogin(page, email, "incorrect-password");

    await expect(
      page.getByText(/Too many attempts\. Please try again in/i),
    ).toBeVisible();

    await expect(page).toHaveURL(/\/login\/?$/);

    const counter = await getCounter("signIn", email);

    expect(counter.attempts).toBe(SIGN_IN_LIMIT + 1);
  });

  test("blocks a correct password while the rate limit is active", async ({
    page,
  }) => {
    const email = await createApprovedUser();

    await exhaustSignInLimit(page, email);

    await submitLogin(page, email, password);

    await expect(
      page.getByText(/Too many attempts\. Please try again in/i),
    ).toBeVisible();

    await expect(page).toHaveURL(/\/login\/?$/);

    // A blocked authentication must not create a session.
    const result = await pool.query(
      `
        SELECT COUNT(*)::integer AS count
        FROM public.user_sessions AS s
        JOIN public.users AS u
          ON u.id = s.user_id
        WHERE u.email = $1
      `,
      [email],
    );

    expect(result.rows[0].count).toBe(0);
  });

  test("allows login again after the rate limit expires", async ({ page }) => {
    const email = await createApprovedUser();

    await exhaustSignInLimit(page, email);

    await submitLogin(page, email, password);

    await expect(
      page.getByText(/Too many attempts\. Please try again in/i),
    ).toBeVisible();

    // Simulate expiration without waiting 15 minutes.
    await expireCounter("signIn", email);

    await submitLogin(page, email, password);

    await expect(page).toHaveURL(/\/dashboard\/?$/);

    const counter = await getCounter("signIn", email);

    expect(counter.attempts).toBe(1);

    // Confirm that authentication created a real session.
    const result = await pool.query(
      `
        SELECT COUNT(*)::integer AS count
        FROM public.user_sessions AS s
        JOIN public.users AS u
          ON u.id = s.user_id
        WHERE u.email = $1
          AND s.revoked_at IS NULL
          AND s.expires_at > CURRENT_TIMESTAMP
      `,
      [email],
    );

    expect(result.rows[0].count).toBe(1);
  });
});

// =========================================
// SIGN-UP RATE LIMITING
// =========================================

test.describe("Authentication rate limiting: sign up", () => {
  test("blocks repeated registration attempts without creating duplicate accounts", async ({
    page,
  }) => {
    const email = createEmail();

    // First registration should succeed.
    await submitRegistration(page, email);

    await expect(
      page.getByText(/Your registration was successful!/i),
    ).toBeVisible();

    // Subsequent attempts within the limit should
    // return the duplicate email message.
    for (let attempt = 1; attempt < SIGN_UP_LIMIT; attempt++) {
      await submitRegistration(page, email);

      await expect(
        page.getByText("An account with this email address already exists.", {
          exact: true,
        }),
      ).toBeVisible();
    }

    // Fourth attempt should be rate limited.
    await submitRegistration(page, email);

    await expect(
      page.getByText(/Too many attempts\. Please try again in/i),
    ).toBeVisible();

    await expect(page).toHaveURL(/\/sign-up\/?$/);

    const counter = await getCounter("signUp", email);

    expect(counter.attempts).toBe(SIGN_UP_LIMIT + 1);

    // Confirm that exactly one account exists.
    const result = await pool.query(
      `
        SELECT account_status
        FROM public.users
        WHERE email = $1
      `,
      [email],
    );

    expect(result.rows).toHaveLength(1);

    expect(result.rows[0].account_status).toBe("pending");
  });
});
