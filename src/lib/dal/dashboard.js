import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { getCurrentUser } from "@/lib/auth";
import { getCachedUserProfile } from "@/lib/users";
import { getCachedTicketsForIdentity } from "@/lib/dal/cached-tickets";
import { TICKET_MODE_BY_ROLE } from "@/lib/authorization";

function normalizeStatus(status) {
  return String(status ?? "")
    .toLowerCase()
    .trim()
    .replace(/[_\s]+/g, "-");
}

// =========================================
// CACHED DASHBOARD DATA
// =========================================

async function getCachedDashboardData(userId, role) {
  "use cache";

  cacheLife("minutes");

  cacheTag("tickets", `tickets:${userId}`, "users", `user:${userId}`);

  const mode = TICKET_MODE_BY_ROLE[role];

  const [profile, result] = await Promise.all([
    getCachedUserProfile(userId),

    getCachedTicketsForIdentity(
      userId,
      role,
      mode,
      "",
      "all",
      "all",
      "newest",
      1,
      false,
    ),
  ]);

  if (!profile || !result) {
    return null;
  }

  const tickets = result.tickets;

  const countByStatus = (status) =>
    tickets.filter((ticket) => normalizeStatus(ticket.status) === status)
      .length;

  const statistics = {
    total: tickets.length,
    open: countByStatus("open"),
    inProgress: countByStatus("in-progress"),
    resolved: countByStatus("resolved"),
    closed: countByStatus("closed"),
  };

  statistics.active = statistics.open + statistics.inProgress;
  statistics.pending = statistics.active;

  const activeTickets = tickets
    .filter((ticket) =>
      ["open", "in-progress"].includes(normalizeStatus(ticket.status)),
    )
    .slice(0, 6);

  const recentTickets = tickets.slice(0, 6);

  const resolvedTickets = tickets
    .filter((ticket) => normalizeStatus(ticket.status) === "resolved")
    .slice(0, 6);

  return {
    user: {
      ...profile,
      role,
    },

    statistics,
    activeTickets,
    recentTickets,
    resolvedTickets,
    totalTickets: tickets.length,
  };
}

// =========================================
// PUBLIC DASHBOARD FUNCTION
// =========================================

export async function getDashboardData() {
  // Always validate the current session outside the cache.
  const user = await getCurrentUser();

  if (!user || !TICKET_MODE_BY_ROLE[user.role]) {
    return null;
  }

  return getCachedDashboardData(String(user.id), user.role);
}

// =========================================
// CURRENT USER DATA
// =========================================

export async function getCurrentUserData() {
  // Validate the session outside the cache.
  const user = await getCurrentUser();

  if (!user || !TICKET_MODE_BY_ROLE[user.role]) {
    return null;
  }

  const profile = await getCachedUserProfile(String(user.id));

  if (!profile) {
    return null;
  }

  return {
    ...profile,
    role: user.role,
  };
}
