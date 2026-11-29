import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { redirect } from "next/navigation";

import { canAccessAdminArea } from "@/lib/authorization";
import { getCurrentUser } from "@/lib/auth";

import pool from "@/lib/db";

// =========================================
// CACHED REPORTED TICKETS
// =========================================

async function getCachedReportedTickets() {
  "use cache";

  cacheLife("minutes");

  cacheTag("ticket-reports", "tickets");

  const result = await pool.query(
    `
      SELECT
        t.id::text AS id,
        t.title,
        t.description,
        t.status,
        t.priority,
        t.report_status,
        t.created_at,
        t.updated_at,

        t.user_id::text AS user_id,
        t.assigned_to::text AS assigned_to,

        creator.full_name AS creator_name,
        assignee.full_name AS assignee_name

      FROM public.tickets t

      JOIN public.users creator
        ON creator.id = t.user_id

      LEFT JOIN public.users assignee
        ON assignee.id = t.assigned_to

      WHERE t.report_status = TRUE

      ORDER BY
        t.updated_at DESC,
        t.id DESC
    `,
  );

  return result.rows.map((ticket) => ({
    ...ticket,
    created_at: new Date(ticket.created_at).toISOString(),
    updated_at: new Date(ticket.updated_at).toISOString(),
  }));
}

// =========================================
// PUBLIC ADMIN REPORTS FUNCTION
// =========================================

export async function getReportedTickets() {
  // Authenticate outside the persistent cache.
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  // Only administrators may retrieve reported tickets.
  if (!canAccessAdminArea(user)) {
    redirect("/dashboard");
  }

  return getCachedReportedTickets();
}
