import { test, expect } from "@playwright/test";
import pg from "pg";
import bcrypt from "bcryptjs";
import { randomUUID, createHmac } from "node:crypto";

const suffix = randomUUID();
const password = `E2e-${randomUUID()}`;
const email = (role) => `${role}-${suffix}@example.test`;
const roles = ["user", "agent", "admin", "pending"];
let pool;

function hashRateLimitKey(key) {
  return createHmac("sha256", process.env.RATE_LIMIT_SECRET)
    .update(key)
    .digest("hex");
}

test.beforeAll(async () => {
  if (process.env.DB_TEST_NAME !== "supportdesk_test")
    throw new Error("Unsafe E2E database");
  const candidate = new pg.Pool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_TEST_NAME,
  });
  try {
    const { rows } = await candidate.query("SELECT current_database() AS name");
    if (rows[0].name !== "supportdesk_test")
      throw new Error("Wrong E2E database");
  } catch (error) {
    await candidate.end();
    throw error;
  }
  pool = candidate;
  const hash = await bcrypt.hash(password, 12);
  for (const role of roles) {
    await pool.query(
      "INSERT INTO public.users (full_name,email,password_hash,role,account_status) VALUES ($1,$2,$3,$4,$5) RETURNING id",
      [
        `E2E ${role} ${suffix}`,
        email(role),
        hash,
        role === "pending" ? "user" : role,
        role === "pending" ? "pending" : "approved",
      ],
    );
  }
});
test.afterAll(async () => {
  if (!pool) return;
  try {
    const emails = roles.map(email);
    const rateLimitHashes = emails.flatMap((address) => [
      hashRateLimitKey(`signIn:email:${address}`),
      hashRateLimitKey(`signUp:email:${address}`),
    ]);
    await pool.query(
      `DELETE FROM public.auth_rate_limits WHERE key_hash = ANY($1::text[])`,
      [rateLimitHashes],
    );
    await pool.query(
      `DELETE FROM public.tickets WHERE user_id IN (SELECT id FROM public.users WHERE email = ANY($1::text[]))`,
      [emails],
    );
    await pool.query(`DELETE FROM public.users WHERE email = ANY($1::text[])`, [
      emails,
    ]);
  } finally {
    await pool.end();
  }
});
async function login(page, role, secret = password) {
  await page.goto("/login");
  await page.getByLabel("Email Address").fill(email(role));
  await page.getByLabel("Password", { exact: true }).fill(secret);
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
}
async function approvedLogin(page, role) {
  await login(page, role);
  await expect(page).toHaveURL(/\/dashboard\/?$/);
}
test("guest is redirected to login", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login\/?$/);
});
test("incorrect password is rejected", async ({ page }) => {
  await login(page, "user", "incorrect-password");
  await expect(
    page.getByText("Invalid email or password.", { exact: true }),
  ).toBeVisible();
});
test("pending account cannot log in", async ({ page }) => {
  await login(page, "pending");
  await expect(
    page.getByText("Your account is awaiting administrator approval.", {
      exact: true,
    }),
  ).toBeVisible();
});
test("normal user cannot open admin users page", async ({ page }) => {
  await approvedLogin(page, "user");
  await page.goto("/admin/users");
  await expect(page).toHaveURL(/\/dashboard\/?$/);
});
for (const role of ["agent", "admin"]) {
  test(role + " cannot open the create ticket form", async ({ page }) => {
    await approvedLogin(page, role);
    await page.goto("/tickets/new");
    await expect(page).toHaveURL(/\/dashboard\/?$/);
  });
}
test("ticket lifecycle: create, view, report", async ({ page }) => {
  await approvedLogin(page, "user");
  const title = `E2E printer ${suffix}`;
  // Create ticket
  await page.goto("/tickets/new");
  await page.getByLabel("Ticket Title").fill(title);
  await page.getByLabel("Description").fill("Printer is not responding.");
  await page.getByLabel("Priority").selectOption("high");
  await page
    .getByRole("button", { name: "Create Ticket", exact: true })
    .click();
  await expect(page).toHaveURL(/\/tickets\/?$/);
  await page.getByRole("link", { name: title, exact: true }).click();
  await expect(
    page.getByRole("heading", { name: title, exact: true }),
  ).toBeVisible();
  const ticketId = new URL(page.url()).pathname.split("/").pop();
  // Report ticket
  await page
    .getByRole("button", { name: "Report Ticket", exact: true })
    .click();
  await page.waitForTimeout(1000);
  // Verify ticket reported in DB.
  await expect
    .poll(async () => {
      const result = await pool.query(
        "SELECT report_status FROM public.tickets WHERE id=$1",
        [ticketId],
      );
      return result.rows[0]?.report_status === true;
    })
    .toBe(true);
  // Cleanup
  await pool.query(
    "UPDATE public.tickets SET report_status = FALSE WHERE id=$1",
    [ticketId],
  );
});
