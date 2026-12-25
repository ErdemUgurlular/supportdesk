import "server-only";

import { getCurrentUser } from "@/lib/auth";
import { getUserProfile } from "@/lib/users";
import { getTickets } from "@/lib/tickets";
import { TICKET_MODE_BY_ROLE } from "@/lib/authorization";

function normalizeStatus(status) {
  return String(status ?? "")
    .toLowerCase()
    .trim()
    .replace(/[_\s]+/g, "-");
}

// =========================================
// DASHBOARD DATA
// =========================================

async function loadDashboardData(userId, role) {
  const mode = TICKET_MODE_BY_ROLE[role];

  const [profile, result] = await Promise.all([
    getUserProfile(userId),

    getTickets({ userId, role, mode, paginate: false }),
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
  const user = await getCurrentUser();

  if (!user || !TICKET_MODE_BY_ROLE[user.role]) {
    return null;
  }

  return loadDashboardData(String(user.id), user.role);
}

// =========================================
// CURRENT USER DATA
// =========================================

export async function getCurrentUserData() {
  const user = await getCurrentUser();

  if (!user || !TICKET_MODE_BY_ROLE[user.role]) {
    return null;
  }

  const profile = await getUserProfile(String(user.id));

  if (!profile) {
    return null;
  }

  return {
    ...profile,
    role: user.role,
  };
}
