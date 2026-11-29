import { test, expect } from "@playwright/test";
import pg from "pg";
import bcrypt from "bcryptjs";
import { randomUUID, createHmac } from "node:crypto";

const suffix = randomUUID();
const password = `E2e-${randomUUID()}`;
const email = (role) => `${role}-${suffix}@example.test`;
const roles = ["user", "agent", "admin", "pending"];
let pool;
let agentId;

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
    const { rows } = await pool.query(
      "INSERT INTO public.users (full_name,email,password_hash,role,account_status) VALUES ($1,$2,$3,$4,$5) RETURNING id",
      [
        `E2E ${role} ${suffix}`,
        email(role),
        hash,
        role === "pending" ? "user" : role,
        role === "pending" ? "pending" : "approved",
      ],
    );
    if (role === "agent") agentId = String(rows[0].id);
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

    // Remove authentication rate limiting counters.
    await pool.query(
      `
        DELETE FROM public.auth_rate_limits
        WHERE key_hash = ANY($1::text[])
      `,
      [rateLimitHashes],
    );

    // Remove tickets belonging to test users.
    await pool.query(
      `
        DELETE FROM public.tickets
        WHERE user_id IN (
          SELECT id
          FROM public.users
          WHERE email = ANY($1::text[])
        )
      `,
      [emails],
    );

    // Remove test users and their sessions.
    await pool.query(
      `
        DELETE FROM public.users
        WHERE email = ANY($1::text[])
      `,
      [emails],
    );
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
test("ticket lifecycle across user, admin and agent", async ({ browser }) => {
  const contexts = [];
  async function actor(role) {
    const context = await browser.newContext();
    contexts.push(context);
    const page = await context.newPage();
    await approvedLogin(page, role);
    return page;
  }
  try {
    const user = await actor("user");
    const title = `E2E printer ${suffix}`;
    await user.goto("/tickets/new");
    await user.getByLabel("Ticket Title").fill(title);
    await user.getByLabel("Description").fill("Printer is not responding.");
    await user.getByLabel("Priority").selectOption("high");
    await user
      .getByRole("button", { name: "Create Ticket", exact: true })
      .click();
    await expect(user).toHaveURL(/\/tickets\/?$/);
    await user.getByRole("link", { name: title, exact: true }).click();
    await expect(
      user.getByRole("heading", { name: title, exact: true }),
    ).toBeVisible();
    const ticketPath = new URL(user.url()).pathname;
    const admin = await actor("admin");
    await admin.goto(ticketPath);
    await admin.getByLabel("Available Agents").selectOption(agentId);
    await admin.getByRole("button", { name: "Save Assignment" }).click();
    const ticketId = ticketPath.split("/").pop();
    await expect
      .poll(async () =>
        (
          await pool.query(
            "SELECT assigned_to FROM public.tickets WHERE id=$1",
            [ticketId],
          )
        ).rows[0]?.assigned_to?.toString(),
      )
      .toBe(agentId);
    const agent = await actor("agent");
    await agent.goto("/assigned-tickets");
    await agent.getByRole("link", { name: title, exact: true }).click();
    await agent.getByLabel("Change Ticket Status").selectOption("resolved");
    await expect
      .poll(
        async () =>
          (
            await pool.query("SELECT status FROM public.tickets WHERE id=$1", [
              ticketId,
            ])
          ).rows[0]?.status,
      )
      .toBe("resolved");
    await agent
      .getByPlaceholder("Write a message...")
      .fill("Printer repaired.");
    await agent.getByRole("button", { name: "Send Message" }).click();
    await expect
      .poll(async () => {
        const result = await pool.query(
          `
        SELECT COUNT(*)::integer AS count
        FROM public.ticket_comments
        WHERE ticket_id = $1
          AND message = $2
      `,
          [ticketId, "Printer repaired."],
        );

        return result.rows[0].count;
      })
      .toBe(1);
    await expect(
      agent.getByText("Printer repaired.", { exact: true }),
    ).toBeVisible();
    await user.reload();
    await user.goto(`/tickets/${ticketId}`);
    await expect(user).toHaveURL(new RegExp(`/tickets/${ticketId}/?$`));
    await expect(
      user.getByText("Printer repaired.", { exact: true }),
    ).toBeVisible();
    await user
      .getByRole("button", { name: "Report Ticket", exact: true })
      .click();
    await expect(
      user.getByRole("button", { name: "Ticket Reported" }),
    ).toBeDisabled();
    await admin.goto("/admin/reports");
    const report = admin.locator("article").filter({
      has: admin.getByRole("heading", { name: title, exact: true }),
    });
    await expect(report).toBeVisible();
    await report.getByRole("button", { name: "Remove Report" }).click();
    await expect(report).toHaveCount(0);
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
  }
});
