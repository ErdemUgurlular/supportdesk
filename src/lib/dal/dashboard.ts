import "server-only";
import { getCurrentUser } from "@/lib/auth";
import { getUserProfile } from "@/lib/users";
import { isValidRole } from "@/lib/authorization";
import type { TicketCounts, TicketPreview, UserRole } from "@/lib/domain";
import pool from "@/lib/db";
import { ticketScope } from "./ticket-scope";

const previewFilters = {
  recent: "TRUE",
  active: "t.status IN ('open','in_progress')",
  resolved: "t.status = 'resolved'",
};

async function loadDashboardData(userId: string, role: UserRole) {
  const scope = ticketScope(role);
  const params = role === "admin" ? [] : [userId];
  async function preview(kind: keyof typeof previewFilters) {
    const { rows } = await pool.query<TicketPreview>(
      `
    SELECT t.id, t.title, t.description, t.status, t.priority,
           t.created_at AS "createdAt", t.updated_at AS "updatedAt",
           CASE WHEN a.id IS NOT NULL THEN json_build_object('name', a.full_name) END AS "assignedTo"
    FROM public.tickets t LEFT JOIN public.users a ON a.id=t.assigned_to
    WHERE ${scope} AND ${previewFilters[kind]}
    ORDER BY t.created_at DESC, t.id DESC
    LIMIT 6`,
      params,
    );
    return rows;
  }
  const [profile, counts, activeTickets, resolvedTickets, recentTickets] =
    await Promise.all([
      getUserProfile(userId),
      pool.query<TicketCounts>(
        `
    SELECT count(*)::int AS total,
           count(*) FILTER (WHERE status='open')::int AS open,
           count(*) FILTER (WHERE status='in_progress')::int AS "inProgress",
           count(*) FILTER (WHERE status='resolved')::int AS resolved,
           count(*) FILTER (WHERE status='closed')::int AS closed
    FROM public.tickets t WHERE ${scope}`,
        params,
      ),
      role === "user" ? preview("active") : [],
      role === "user" ? preview("resolved") : [],
      role === "user" ? [] : preview("recent"),
    ]);
  if (!profile) return null;
  const stats = counts.rows[0];
  const active = stats.open + stats.inProgress;
  return {
    user: { ...profile, role },
    statistics: { ...stats, active, pending: active },
    activeTickets,
    recentTickets,
    resolvedTickets,
    totalTickets: stats.total,
  };
}

export async function getDashboardData() {
  const user = await getCurrentUser();
  if (!user || !isValidRole(user.role)) return null;
  return loadDashboardData(String(user.id), user.role);
}

export async function getCurrentUserData() {
  const user = await getCurrentUser();
  if (!user || !isValidRole(user.role)) return null;
  const profile = await getUserProfile(String(user.id));
  return profile ? { ...profile, role: user.role } : null;
}
