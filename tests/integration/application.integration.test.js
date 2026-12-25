import { addInternalNote } from "@/lib/actions/tickets/notes";
import { getInternalNotes } from "@/lib/dal/ticket-notes";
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
import { randomUUID } from "node:crypto";

const mocks = vi.hoisted(() => ({
  cookieValues: new Map(),
  currentUserOverride: undefined,
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get(name) {
      const value = mocks.cookieValues.get(name);
      return value === undefined ? undefined : { value };
    },
    set(name, value) {
      mocks.cookieValues.set(name, value);
    },
    delete(name) {
      mocks.cookieValues.delete(name);
    },
  }),
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn((destination) => {
    throw new Error(`NEXT_REDIRECT:${destination}`);
  }),
}));

import { createTicketAction } from "@/lib/actions/ticket-actions";

vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    getCurrentUser: vi.fn(async () => {
      if (mocks.currentUserOverride !== undefined) {
        return mocks.currentUserOverride;
      }
      return actual.getCurrentUser();
    }),
  };
});

import pool from "@/lib/db";
import { getDashboardData } from "@/lib/dal/dashboard";
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  createSession,
  deleteSession,
  getCurrentUser,
  hashRefreshToken,
} from "@/lib/auth";
import { createPendingUser, emailExists, getUserByEmail } from "@/lib/users";
import { getTickets } from "@/lib/tickets";
import {
  updateAccountStatus,
  updateUserRole,
  deleteUser,
} from "@/lib/actions/admin-actions";
import {
  addTicketCommentAction,
  updateTicketStatusAction,
  reportTicketAction,
  unreportTicketAction,
  assignTicketAction,
} from "@/lib/actions/ticket-details-actions";

const EXPECTED_DATABASE_NAME = "supportdesk_test";
const createdUserIds = [];
const createdTicketIds = [];

function assertTestDatabaseConfiguration() {
  if (process.env.DB_TEST_NAME !== EXPECTED_DATABASE_NAME) {
    throw new Error(
      `Integration tests are blocked. Set DB_NAME=${EXPECTED_DATABASE_NAME} in .env.test.local; received ${JSON.stringify(process.env.DB_NAME ?? null)}.`,
    );
  }
}

async function createUser({ role = "user", status = "approved" } = {}) {
  const email = `vitest-${randomUUID()}@example.test`;
  const result = await pool.query(
    `
      INSERT INTO public.users (
        full_name,
        email,
        password_hash,
        role,
        account_status
      )
      VALUES ($1, $2, $3, $4, $5)
      RETURNING id::text AS id, full_name, email, role, account_status
    `,
    [`Vitest ${role}`, email, "integration-test-hash", role, status],
  );

  const user = result.rows[0];
  createdUserIds.push(user.id);
  return user;
}

function makeFormData(values = {}) {
  return {
    get(name) {
      return values[name] ?? null;
    },
  };
}

async function createTicket({
  ownerId,
  assignedTo = null,
  title,
  description = "Integration test ticket description",
  status = "open",
  priority = "medium",
  reportStatus,
}) {
  const columns = [
    "title",
    "description",
    "status",
    "priority",
    "user_id",
    "assigned_to",
  ];
  const values = [title, description, status, priority, ownerId, assignedTo];

  if (typeof reportStatus === "boolean") {
    columns.push("report_status");
    values.push(reportStatus);
  }

  const placeholders = values.map((_, index) => `$${index + 1}`).join(", ");
  const result = await pool.query(
    `
      INSERT INTO public.tickets (${columns.join(", ")})
      VALUES (${placeholders})
      RETURNING id::text AS id, report_status
    `,
    values,
  );

  const ticket = result.rows[0];
  createdTicketIds.push(ticket.id);
  return ticket;
}

async function cleanupFixtures() {
  if (createdTicketIds.length > 0) {
    await pool.query(
      "DELETE FROM public.ticket_comments WHERE ticket_id = ANY($1::bigint[])",
      [createdTicketIds],
    );
    await pool.query(
      "DELETE FROM public.tickets WHERE id = ANY($1::bigint[])",
      [createdTicketIds],
    );
    createdTicketIds.length = 0;
  }

  if (createdUserIds.length > 0) {
    await pool.query(
      "DELETE FROM public.ticket_comments WHERE user_id = ANY($1::bigint[])",
      [createdUserIds],
    );
    await pool.query(
      "DELETE FROM public.user_sessions WHERE user_id = ANY($1::bigint[])",
      [createdUserIds],
    );
    await pool.query("DELETE FROM public.users WHERE id = ANY($1::bigint[])", [
      createdUserIds,
    ]);
    createdUserIds.length = 0;
  }
}

beforeAll(async () => {
  assertTestDatabaseConfiguration();

  const result = await pool.query("SELECT current_database() AS name");
  if (result.rows[0]?.name !== EXPECTED_DATABASE_NAME) {
    throw new Error(
      `Connected to ${JSON.stringify(result.rows[0]?.name)} instead of ${EXPECTED_DATABASE_NAME}. Integration tests were stopped.`,
    );
  }
});

beforeEach(() => {
  mocks.cookieValues.clear();
  mocks.currentUserOverride = undefined;
});

afterEach(async () => {
  mocks.cookieValues.clear();
  await cleanupFixtures();
});

afterAll(async () => {
  await pool.end();
});

describe("PostgreSQL integration: user registration and account constraints", () => {
  it("creates a pending user with a normalized email through the application data-access function", async () => {
    const email = `  PERSON-${randomUUID()}@Example.Test  `;
    const createdUser = await createPendingUser({
      fullName: "  Integration User  ",
      email,
      passwordHash: "integration-password-hash",
    });
    createdUserIds.push(String(createdUser.id));

    expect(createdUser.full_name).toBe("Integration User");
    expect(createdUser.email).toBe(email.trim().toLowerCase());
    expect(createdUser.role).toBe("user");
    expect(createdUser.account_status).toBe("pending");

    const foundUser = await getUserByEmail(email.trim());
    expect(foundUser).toMatchObject({
      id: createdUser.id,
      email: email.trim().toLowerCase(),
      account_status: "pending",
    });

    expect(await emailExists(email)).toBe(true);
  });

  it("enforces case-insensitive unique email addresses in PostgreSQL", async () => {
    const user = await createUser();

    await expect(
      pool.query(
        `INSERT INTO public.users (full_name, email, password_hash)
         VALUES ($1, $2, $3)`,
        ["Duplicate Email", user.email.toUpperCase(), "another-hash"],
      ),
    ).rejects.toMatchObject({ code: "23505" });
  });

  it("rejects unsupported roles and account statuses at the database layer", async () => {
    await expect(
      pool.query(
        `INSERT INTO public.users (full_name, email, password_hash, role)
         VALUES ($1, $2, $3, $4)`,
        [
          "Invalid Role",
          `invalid-role-${randomUUID()}@example.test`,
          "hash",
          "superuser",
        ],
      ),
    ).rejects.toMatchObject({ code: "23514" });

    await expect(
      pool.query(
        `INSERT INTO public.users (full_name, email, password_hash, account_status)
         VALUES ($1, $2, $3, $4)`,
        [
          "Invalid Status",
          `invalid-status-${randomUUID()}@example.test`,
          "hash",
          "blocked",
        ],
      ),
    ).rejects.toMatchObject({ code: "23514" });
  });

  it.each(["agent", "admin"])(
    "rejects ticket creation by an approved %s in both the action and database",
    async (role) => {
      const account = await createUser({ role });
      mocks.currentUserOverride = account;
      const form = makeFormData({
        title: "Printer issue",
        description: "The printer is offline.",
        priority: "medium",
      });
      await expect(createTicketAction(null, form)).resolves.toMatchObject({
        type: "error",
        message: expect.stringContaining("user role"),
      });
      await expect(
        pool.query(
          "INSERT INTO public.tickets (title,description,user_id) VALUES ($1,$2,$3)",
          [form.get("title"), form.get("description"), account.id],
        ),
      ).rejects.toMatchObject({ code: "42501" });
    },
  );

  it("blocks pending users from creating tickets through the database trigger", async () => {
    const pendingUser = await createUser({ status: "pending" });

    await expect(
      pool.query(
        `INSERT INTO public.tickets (title, description, user_id)
         VALUES ($1, $2, $3)`,
        ["Pending user ticket", "This insert must be blocked.", pendingUser.id],
      ),
    ).rejects.toMatchObject({ code: "42501" });
  });
});

describe("PostgreSQL integration: ticket access and queries", () => {
  beforeEach(async () => {
    // Clean up any leftover tickets from E2E tests to ensure test isolation.
    await pool.query("DELETE FROM public.ticket_comments");
    await pool.query("DELETE FROM public.tickets");
    await pool.query(
      "DELETE FROM public.users WHERE email LIKE '%@example.test'",
    );
  });

  it("loads dashboard totals and previews for the signed-in owner", async () => {
    const owner = await createUser();
    const other = await createUser();
    mocks.currentUserOverride = owner;
    await createTicket({ ownerId: owner.id, title: "Own request" });
    await createTicket({ ownerId: other.id, title: "Other request" });

    const dashboard = await getDashboardData();
    expect(dashboard.statistics).toMatchObject({ total: 1, open: 1 });
    expect(dashboard.activeTickets.map((ticket) => ticket.title)).toEqual([
      "Own request",
    ]);
  });

  it("counts the full role scope and limits each dashboard preview independently", async () => {
    const owner = await createUser();
    const other = await createUser();
    const agent = await createUser({ role: "agent" });
    const admin = await createUser({ role: "admin" });
    for (let i = 0; i < 16; i++) {
      await createTicket({
        ownerId: owner.id,
        assignedTo: agent.id,
        title: "Request " + i,
        status: i < 8 ? "resolved" : i === 8 ? "open" : "in_progress",
      });
    }
    await createTicket({
      ownerId: other.id,
      title: "Unassigned",
      status: "closed",
    });
    mocks.currentUserOverride = owner;
    const mine = await getDashboardData();
    expect(mine.statistics).toMatchObject({
      total: 16,
      open: 1,
      inProgress: 7,
      resolved: 8,
      closed: 0,
      active: 8,
    });
    expect(mine.activeTickets).toHaveLength(6);
    expect(mine.activeTickets[0].title).toBe("Request 15");
    expect(mine.resolvedTickets).toHaveLength(6);
    expect(mine.resolvedTickets[0].title).toBe("Request 7");
    mocks.currentUserOverride = agent;
    const assigned = await getDashboardData();
    expect(assigned.statistics.total).toBe(16);
    expect(assigned.recentTickets).toHaveLength(6);
    expect(assigned.recentTickets[0].title).toBe("Request 15");
    mocks.currentUserOverride = admin;
    const all = await getDashboardData();
    expect(all.statistics).toMatchObject({ total: 17, closed: 1 });
    expect(all.recentTickets).toHaveLength(6);
    expect(all.recentTickets[0].assignedTo).toBeNull();
    expect(all.recentTickets[1].assignedTo.name).toBe(agent.full_name);
  });

  it("restricts account management to administrators across action modules", async () => {
    const pending = await createUser({ status: "pending" });
    mocks.currentUserOverride = await createUser();
    await expect(updateAccountStatus(pending.id, "approved")).rejects.toThrow(
      /not authorized/,
    );
    await expect(updateUserRole(pending.id, "agent")).rejects.toThrow(
      /not authorized/,
    );
    await expect(deleteUser(pending.id)).rejects.toThrow(/not authorized/);
    mocks.currentUserOverride = await createUser({ role: "admin" });
    await expect(
      updateAccountStatus(pending.id, "approved"),
    ).resolves.toMatchObject({ changed: true });
    await expect(updateUserRole(pending.id, "agent")).resolves.toMatchObject({
      changed: true,
    });
    expect((await getUserByEmail(pending.email)).role).toBe("agent");
    await expect(deleteUser(pending.id)).resolves.toMatchObject({
      success: true,
    });
  });

  it("enforces ticket ownership, assignment and report permissions across actions", async () => {
    const owner = await createUser();
    const agent = await createUser({ role: "agent" });
    const { id } = await createTicket({
      ownerId: owner.id,
      assignedTo: agent.id,
      title: "Shared permissions",
    });
    const comment = () =>
      addTicketCommentAction(id, null, makeFormData({ message: "Hello" }));
    mocks.currentUserOverride = await createUser({ role: "agent" });
    expect((await comment()).type).toBe("error");
    expect((await reportTicketAction(id)).type).toBe("error");
    expect((await updateTicketStatusAction(id, "resolved")).type).toBe("error");
    mocks.currentUserOverride = owner;
    expect((await comment()).type).toBe("success");
    expect((await reportTicketAction(id)).type).toBe("success");
    expect((await updateTicketStatusAction(id, "resolved")).type).toBe("error");
    mocks.currentUserOverride = agent;
    expect((await updateTicketStatusAction(id, "resolved")).type).toBe(
      "success",
    );
    expect((await unreportTicketAction(id)).type).toBe("error");
    mocks.currentUserOverride = await createUser({ role: "admin" });
    expect((await unreportTicketAction(id)).type).toBe("success");
  });

  it("keeps internal notes out of public data and checks reassignment", async () => {
    const owner = await createUser(),
      agent = await createUser({ role: "agent" }),
      admin = await createUser({ role: "admin" });
    const { id } = await createTicket({
      ownerId: owner.id,
      title: "Private test",
    });
    const save = (note = "Private handoff") =>
      addInternalNote(id, makeFormData({ note }));
    for (const user of [owner, agent]) {
      mocks.currentUserOverride = user;
      expect((await save()).ok).toBe(false);
    }
    await pool.query("UPDATE tickets SET assigned_to=$2 WHERE id=$1", [
      id,
      agent.id,
    ]);
    expect((await save(" ")).ok).toBe(false);
    expect((await save("x".repeat(5001))).ok).toBe(false);
    expect((await save()).ok).toBe(true);
    await pool.query("UPDATE tickets SET assigned_to=NULL WHERE id=$1", [id]);
    expect((await save()).ok).toBe(false);
    expect(await getInternalNotes(id)).toHaveLength(0);
    mocks.currentUserOverride = admin;
    expect(await getInternalNotes(id)).toHaveLength(1);
    mocks.currentUserOverride = owner;
    expect(await getInternalNotes(id)).toHaveLength(0);
    expect(
      (
        await pool.query("SELECT * FROM ticket_comments WHERE ticket_id=$1", [
          id,
        ])
      ).rowCount,
    ).toBe(0);
    await pool.query(
      "UPDATE tickets SET status='resolved', report_status=true WHERE id=$1",
      [id],
    );
    await pool.query("UPDATE tickets SET status='resolved' WHERE id=$1", [id]);
    const events = await pool.query(
      "SELECT * FROM ticket_activity WHERE ticket_id=$1 ORDER BY id",
      [id],
    );
    expect(events.rows.map((e) => e.event_type)).toEqual([
      "created",
      "assignment",
      "assignment",
      "status",
      "report",
    ]);
    expect(JSON.stringify(events.rows)).not.toContain("Private handoff");
    await pool.query("DELETE FROM tickets WHERE id=$1", [id]);
    for (const table of ["ticket_activity", "ticket_notes"])
      expect(
        (
          await pool.query("SELECT * FROM " + table + " WHERE ticket_id=$1", [
            id,
          ])
        ).rowCount,
      ).toBe(0);
  });
  it("returns tickets according to the actual user, agent, and admin scopes", async () => {
    const owner = await createUser({ role: "user" });
    const otherOwner = await createUser({ role: "user" });
    const agent = await createUser({ role: "agent" });
    const admin = await createUser({ role: "admin" });

    await createTicket({
      ownerId: owner.id,
      assignedTo: agent.id,
      title: "VPN printer connection",
      description: "The printer is disconnected from the VPN network.",
      status: "open",
      priority: "urgent",
    });
    await createTicket({
      ownerId: owner.id,
      title: "Email synchronization issue",
      status: "in_progress",
      priority: "low",
    });
    await createTicket({
      ownerId: otherOwner.id,
      assignedTo: agent.id,
      title: "Other employee laptop issue",
      status: "open",
      priority: "high",
    });

    const mine = await getTickets({
      userId: owner.id,
      role: "user",
      mode: "mine",
      paginate: false,
    });
    expect(mine.totalTickets).toBe(2);
    expect(
      mine.tickets.every((ticket) => String(ticket.userId) === owner.id),
    ).toBe(true);

    const assigned = await getTickets({
      userId: agent.id,
      role: "agent",
      mode: "assigned",
      paginate: false,
    });
    expect(assigned.totalTickets).toBe(2);
    expect(
      assigned.tickets.every(
        (ticket) => String(ticket.assignedToId) === agent.id,
      ),
    ).toBe(true);

    const all = await getTickets({
      userId: admin.id,
      role: "admin",
      mode: "all",
      paginate: false,
    });
    expect(all.totalTickets).toBe(3);
  });

  it("applies search, status, priority compatibility, and pagination using PostgreSQL", async () => {
    const owner = await createUser();

    await createTicket({
      ownerId: owner.id,
      title: "Printer connection failure",
      description: "Printer cannot connect.",
      status: "open",
      priority: "urgent",
    });
    await createTicket({
      ownerId: owner.id,
      title: "Printer driver request",
      description: "Install a new driver.",
      status: "open",
      priority: "low",
    });
    await createTicket({
      ownerId: owner.id,
      title: "Email client problem",
      status: "resolved",
      priority: "urgent",
    });

    const filtered = await getTickets({
      userId: owner.id,
      role: "user",
      mode: "mine",
      search: "printer",
      status: "open",
      priority: "critical",
      paginate: false,
    });

    expect(filtered.totalTickets).toBe(1);
    expect(filtered.tickets[0].title).toBe("Printer connection failure");
    expect(filtered.tickets[0].priority).toBe("urgent");

    for (let index = 0; index < 9; index += 1) {
      await createTicket({
        ownerId: owner.id,
        title: `Pagination ticket ${index + 1}`,
      });
    }

    const secondPage = await getTickets({
      userId: owner.id,
      role: "user",
      mode: "mine",
      page: 2,
    });

    expect(secondPage.totalTickets).toBe(12);
    expect(secondPage.pageSize).toBe(10);
    expect(secondPage.currentPage).toBe(2);
    expect(secondPage.tickets).toHaveLength(2);
  });

  it("rejects invalid role/mode combinations before querying tickets", async () => {
    await expect(
      getTickets({ userId: "1", role: "user", mode: "all" }),
    ).rejects.toThrow("Unauthorized");

    await expect(
      getTickets({ userId: "1", role: "agent", mode: "mine" }),
    ).rejects.toThrow("Unauthorized");
  });

  it("defaults report_status to false and updates updated_at through the trigger", async () => {
    const owner = await createUser();
    const ticket = await createTicket({
      ownerId: owner.id,
      title: "Report status default check",
    });

    expect(ticket.report_status).toBe(false);

    await pool.query(
      "UPDATE public.tickets SET updated_at = TIMESTAMPTZ '2000-01-01 00:00:00+00' WHERE id = $1",
      [ticket.id],
    );

    const result = await pool.query(
      "SELECT updated_at > TIMESTAMPTZ '2001-01-01 00:00:00+00' AS timestamp_was_refreshed FROM public.tickets WHERE id = $1",
      [ticket.id],
    );

    expect(result.rows[0].timestamp_was_refreshed).toBe(true);
  });

  it("sets assigned_to to NULL when an assigned agent is deleted", async () => {
    const owner = await createUser();
    const agent = await createUser({ role: "agent" });
    const ticket = await createTicket({
      ownerId: owner.id,
      assignedTo: agent.id,
      title: "Agent deletion behavior",
    });

    await pool.query("DELETE FROM public.users WHERE id = $1", [agent.id]);

    const result = await pool.query(
      "SELECT assigned_to FROM public.tickets WHERE id = $1",
      [ticket.id],
    );

    expect(result.rows[0].assigned_to).toBeNull();
  });

  it("deletes ticket comments automatically when their ticket is deleted", async () => {
    const owner = await createUser();
    const ticket = await createTicket({
      ownerId: owner.id,
      title: "Comment cascade behavior",
    });

    await pool.query(
      "INSERT INTO public.ticket_comments (ticket_id, user_id, message) VALUES ($1, $2, $3)",
      [ticket.id, owner.id, "Integration comment"],
    );

    await pool.query("DELETE FROM public.tickets WHERE id = $1", [ticket.id]);

    const result = await pool.query(
      "SELECT COUNT(*)::int AS total FROM public.ticket_comments WHERE ticket_id = $1",
      [ticket.id],
    );

    expect(result.rows[0].total).toBe(0);
  });

  it("commits an admin agent assignment using the application's transaction", async () => {
    const owner = await createUser();
    const admin = await createUser({ role: "admin" });
    const agent = await createUser({ role: "agent" });
    const ticket = await createTicket({
      ownerId: owner.id,
      title: "Transaction commit assignment",
    });

    mocks.currentUserOverride = { id: admin.id, role: "admin" };

    const result = await assignTicketAction(
      ticket.id,
      null,
      makeFormData({ assignedTo: agent.id }),
    );

    expect(result).toEqual({
      message: "Ticket assigned successfully.",
      type: "success",
    });

    const storedTicket = await pool.query(
      "SELECT assigned_to::text AS assigned_to FROM public.tickets WHERE id = $1",
      [ticket.id],
    );
    expect(storedTicket.rows[0].assigned_to).toBe(agent.id);
  });

  it("rolls back an assignment when the selected account is not an approved agent", async () => {
    const owner = await createUser();
    const admin = await createUser({ role: "admin" });
    const regularUser = await createUser({ role: "user" });
    const ticket = await createTicket({
      ownerId: owner.id,
      title: "Transaction rollback assignment",
    });

    mocks.currentUserOverride = { id: admin.id, role: "admin" };

    const result = await assignTicketAction(
      ticket.id,
      null,
      makeFormData({ assignedTo: regularUser.id }),
    );

    expect(result).toEqual({
      message: "The selected agent is not available.",
      type: "error",
    });

    const storedTicket = await pool.query(
      "SELECT assigned_to FROM public.tickets WHERE id = $1",
      [ticket.id],
    );
    expect(storedTicket.rows[0].assigned_to).toBeNull();
  });

  it("cascades user session deletion when the owning user is deleted", async () => {
    const user = await createUser();
    const sessionId = randomUUID();
    const tokenHash = randomUUID()
      .replaceAll("-", "")
      .padEnd(64, "a")
      .slice(0, 64);

    await pool.query(
      `INSERT INTO public.user_sessions (
         id, user_id, refresh_token_hash, expires_at, absolute_expires_at
       ) VALUES ($1, $2, $3, CURRENT_TIMESTAMP + INTERVAL '1 day', CURRENT_TIMESTAMP + INTERVAL '7 days')`,
      [sessionId, user.id, tokenHash],
    );

    await pool.query("DELETE FROM public.users WHERE id = $1", [user.id]);

    const sessions = await pool.query(
      "SELECT id FROM public.user_sessions WHERE id = $1",
      [sessionId],
    );
    expect(sessions.rows).toHaveLength(0);
  });
});

describe("PostgreSQL integration: real application session functions", () => {
  it("creates a database session, resolves its user, then revokes it on logout", async () => {
    const user = await createUser();

    await createSession(user.id);

    const accessToken = mocks.cookieValues.get(ACCESS_COOKIE);
    const refreshToken = mocks.cookieValues.get(REFRESH_COOKIE);

    expect(accessToken).toEqual(expect.any(String));
    expect(refreshToken).toEqual(expect.any(String));

    const sessionResult = await pool.query(
      "SELECT id, revoked_at FROM public.user_sessions WHERE refresh_token_hash = $1",
      [hashRefreshToken(refreshToken)],
    );
    expect(sessionResult.rows).toHaveLength(1);
    expect(sessionResult.rows[0].revoked_at).toBeNull();

    await expect(getCurrentUser()).resolves.toMatchObject({
      id: user.id,
      email: user.email,
      role: "user",
      account_status: "approved",
    });

    await deleteSession();

    const revokedResult = await pool.query(
      "SELECT revoked_at FROM public.user_sessions WHERE id = $1",
      [sessionResult.rows[0].id],
    );
    expect(revokedResult.rows[0].revoked_at).not.toBeNull();
    expect(mocks.cookieValues.has(ACCESS_COOKIE)).toBe(false);
    expect(mocks.cookieValues.has(REFRESH_COOKIE)).toBe(false);

    // Re-present the old tokens to verify PostgreSQL revocation checks,
    // rather than relying only on the now-cleared cookie store.
    mocks.cookieValues.set(ACCESS_COOKIE, accessToken);
    mocks.cookieValues.set(REFRESH_COOKIE, refreshToken);
    await expect(getCurrentUser()).resolves.toBeNull();
  });

  it("resolves a user through the refresh token when the access cookie is absent", async () => {
    const user = await createUser();
    await createSession(user.id);
    mocks.cookieValues.delete(ACCESS_COOKIE);

    await expect(getCurrentUser()).resolves.toMatchObject({
      id: user.id,
      email: user.email,
      account_status: "approved",
    });
  });

  it("rejects an expired session using the real PostgreSQL expiry predicates", async () => {
    const user = await createUser();
    await createSession(user.id);

    const refreshToken = mocks.cookieValues.get(REFRESH_COOKIE);
    await pool.query(
      `UPDATE public.user_sessions
       SET expires_at = CURRENT_TIMESTAMP - INTERVAL '1 minute'
       WHERE refresh_token_hash = $1`,
      [hashRefreshToken(refreshToken)],
    );

    await expect(getCurrentUser()).resolves.toBeNull();
  });
});
