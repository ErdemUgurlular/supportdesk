import { getInternalNotes } from "./ticket-notes";
import { ticketAccessSql } from "./ticket-scope";
import { canAccessAdminArea, canUseInternalNotes } from "@/lib/authorization";
import "server-only";

import { redirect } from "next/navigation";

import pool from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { normalizePositiveBigIntId as normalizeTicketId } from "@/lib/validation";

// =========================================
// TICKET DETAILS
// =========================================

async function getTicketDetails(ticketId) {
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
// TICKET COMMENTS
// =========================================

async function getTicketComments(ticketId) {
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
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  const normalizedId = normalizeTicketId(ticketId);

  if (!normalizedId) {
    return null;
  }

  // Check ticket ownership/assignment against PostgreSQL.

  const accessResult = await pool.query(
    `
      SELECT id
      FROM public.tickets

      WHERE id = $1

        AND ${ticketAccessSql}

      LIMIT 1
    `,
    [normalizedId, user.id, user.role],
  );

  if (!accessResult.rows[0]) {
    return null;
  }

  // Only retrieve data after authorization succeeds.
  const [ticket, comments, activity, notes] = await Promise.all([
    getTicketDetails(normalizedId),
    getTicketComments(normalizedId),
    pool.query(
      "SELECT id,event_type,previous_value,new_value,occurred_at FROM public.ticket_activity WHERE ticket_id=$1 ORDER BY occurred_at DESC,id DESC",
      [normalizedId],
    ),
    canUseInternalNotes(user) ? getInternalNotes(normalizedId) : null,
  ]);

  if (!ticket) {
    return null;
  }

  const agents = canAccessAdminArea(user) ? await getAgents() : [];

  return {
    ticket,
    comments,
    activity: activity.rows,
    notes,
    agents,

    currentUser: {
      id: String(user.id),
      name: user.name,
      role: user.role,
    },
  };
}

// =========================================
// APPROVED AGENTS
// =========================================

async function getAgents() {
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
