import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { redirect } from "next/navigation";

import pool from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

// =========================================
// VALIDATE TICKET ID
// =========================================

function normalizeTicketId(value) {
  const id = String(value ?? "").trim();

  if (!/^[1-9]\d{0,18}$/.test(id)) {
    return null;
  }

  if (BigInt(id) > 9223372036854775807n) {
    return null;
  }

  return id;
}

// =========================================
// CACHED TICKET DETAILS
// =========================================

async function getCachedTicketDetails(ticketId) {
  "use cache";

  cacheLife("minutes");

  cacheTag("tickets", `ticket:${ticketId}`);

  const result = await pool.query(
    `
      SELECT
        t.id::text AS id,
        t.title,
        t.description,
        t.status,
        t.priority,
        t.report_status,
        t.user_id::text AS user_id,
        t.assigned_to::text AS assigned_to,
        t.created_at,
        t.updated_at,

        creator.full_name AS creator_name,
        creator.email AS creator_email,

        assignee.full_name AS assignee_name

      FROM public.tickets t

      JOIN public.users creator
        ON creator.id = t.user_id

      LEFT JOIN public.users assignee
        ON assignee.id = t.assigned_to

      WHERE t.id = $1
      LIMIT 1
    `,
    [ticketId],
  );

  const ticket = result.rows[0];

  if (!ticket) {
    return null;
  }

  return {
    ...ticket,
    created_at: new Date(ticket.created_at).toISOString(),
    updated_at: new Date(ticket.updated_at).toISOString(),
  };
}

// =========================================
// CACHED TICKET COMMENTS
// =========================================

async function getCachedTicketComments(ticketId) {
  "use cache";

  cacheLife("minutes");

  cacheTag(
    "ticket-comments",
    `ticket-comments:${ticketId}`,
    `ticket:${ticketId}`,
  );

  const result = await pool.query(
    `
      SELECT
        c.id::text AS id,
        c.ticket_id::text AS ticket_id,
        c.user_id::text AS user_id,
        c.message,
        c.created_at,

        u.full_name AS user_name,
        u.role AS user_role

      FROM public.ticket_comments c

      JOIN public.users u
        ON u.id = c.user_id

      WHERE c.ticket_id = $1

      ORDER BY c.created_at ASC, c.id ASC
    `,
    [ticketId],
  );

  return result.rows.map((comment) => ({
    ...comment,
    created_at: new Date(comment.created_at).toISOString(),
  }));
}

// =========================================
// PUBLIC TICKET DETAILS FUNCTION
// =========================================

export async function getTicketDetailsForCurrentUser(ticketId) {
  // Always authenticate outside the persistent cache.
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  const normalizedId = normalizeTicketId(ticketId);

  if (!normalizedId) {
    return null;
  }

  // Check ticket ownership/assignment against PostgreSQL.
  // This query is intentionally NOT cached.
  const accessResult = await pool.query(
    `
      SELECT id
      FROM public.tickets

      WHERE id = $1

        AND (
          $3::text = 'admin'

          OR (
            $3::text = 'agent'
          AND assigned_to = $2
          )
          OR (
          $3::text = 'user'
          AND user_id = $2
          )
        )

      LIMIT 1
    `,
    [normalizedId, user.id, user.role],
  );

  if (!accessResult.rows[0]) {
    return null;
  }

  // Only retrieve cached data after authorization succeeds.
  const [ticket, comments] = await Promise.all([
    getCachedTicketDetails(normalizedId),
    getCachedTicketComments(normalizedId),
  ]);

  if (!ticket) {
    return null;
  }

  const agents = user.role === "admin" ? await getCachedAgents() : [];

  return {
    ticket,
    comments,
    agents,

    currentUser: {
      id: String(user.id),
      name: user.name,
      role: user.role,
    },
  };
}

// =========================================
// CACHED APPROVED AGENTS
// =========================================

async function getCachedAgents() {
  "use cache";

  // Agent lists can be reused between admin requests.
  cacheLife("minutes");

  // Invalidate this list when user roles or account statuses change.
  cacheTag("users", "agents");

  const result = await pool.query(
    `
      SELECT
        id::text AS id,
        full_name AS name
      FROM public.users
      WHERE role = 'agent'
        AND account_status = 'approved'
      ORDER BY full_name ASC
    `,
  );

  return result.rows;
}
