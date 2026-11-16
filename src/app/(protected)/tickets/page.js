import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getCurrentUser } from "@/lib/auth";
import { getTicketsForCurrentUser } from "@/lib/dal/tickets-for-current-user";

import TicketsPageContent from "@/components/tickets/TicketsPageContent";

const PAGE_SIZE = 10;

const PRIORITY_RANK = {
  low: 1,
  medium: 2,
  high: 3,
  urgent: 4,
};

const VALID_STATUSES = ["all", "open", "in_progress", "resolved", "closed"];

const VALID_PRIORITIES = ["all", "low", "medium", "high", "urgent"];

const VALID_SORTS = ["newest", "oldest", "priorityHigh", "priorityLow"];

// =========================================
// HELPERS
// =========================================

function getSingleValue(value) {
  return Array.isArray(value) ? value[0] : value;
}

function normalizeStatus(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}

// =========================================
// FILTER TICKETS
// =========================================

function filterTickets(tickets, { search, status, priority }) {
  const normalizedSearch = search.trim().toLowerCase();

  return tickets.filter((ticket) => {
    const matchesStatus =
      status === "all" || normalizeStatus(ticket.status) === status;

    const matchesPriority =
      priority === "all" || normalizeStatus(ticket.priority) === priority;

    const searchableText = [
      ticket.id,
      ticket.title,
      ticket.description,
      ticket.priority,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    const matchesSearch =
      !normalizedSearch || searchableText.includes(normalizedSearch);

    return matchesStatus && matchesPriority && matchesSearch;
  });
}

// =========================================
// SORT TICKETS
// =========================================

function sortTickets(tickets, sort) {
  return [...tickets].sort((a, b) => {
    const dateA = new Date(a.createdAt ?? 0).getTime();
    const dateB = new Date(b.createdAt ?? 0).getTime();

    const priorityA = PRIORITY_RANK[normalizeStatus(a.priority)] ?? 0;

    const priorityB = PRIORITY_RANK[normalizeStatus(b.priority)] ?? 0;

    switch (sort) {
      case "oldest":
        return dateA - dateB;

      case "priorityHigh":
        return priorityB - priorityA || dateB - dateA;

      case "priorityLow":
        return priorityA - priorityB || dateB - dateA;

      case "newest":
      default:
        return dateB - dateA;
    }
  });
}

// =========================================
// PAGE CONTENT
// =========================================

async function TicketsContent({ searchParams }) {
  await connection();

  // 1. Authenticate.
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  // 2. Authorize.
  if (user.role !== "user") {
    redirect("/dashboard");
  }

  // 3. Read URL parameters.
  const params = await searchParams;

  const search = String(getSingleValue(params.search) ?? "")
    .trim()
    .slice(0, 100);

  const requestedStatus = normalizeStatus(
    getSingleValue(params.status) ?? "all",
  );

  const requestedPriority = normalizeStatus(
    getSingleValue(params.priority) ?? "all",
  );

  const requestedSort = String(getSingleValue(params.sort) ?? "newest").trim();

  const requestedPage = Number.parseInt(
    String(getSingleValue(params.page) ?? "1"),
    10,
  );

  const status = VALID_STATUSES.includes(requestedStatus)
    ? requestedStatus
    : "all";

  const priority = VALID_PRIORITIES.includes(requestedPriority)
    ? requestedPriority
    : "all";

  const sort = VALID_SORTS.includes(requestedSort) ? requestedSort : "newest";

  const page =
    Number.isSafeInteger(requestedPage) && requestedPage > 0
      ? Math.min(requestedPage, 1000000)
      : 1;

  // =========================================
  // 4. RETRIEVE SHARED CACHED TICKETS
  // =========================================

  const result = await getTicketsForCurrentUser({
    search: "",
    status: "all",
    priority: "all",
    sort: "newest",
    page: 1,
    paginate: false,
  });

  // Same persistent cache as UserDashboard.
  const allTickets = result.tickets;

  // =========================================
  // 5. FILTER AND SORT
  // =========================================

  const filteredTickets = filterTickets(allTickets, {
    search,
    status,
    priority,
  });

  const sortedTickets = sortTickets(filteredTickets, sort);

  // =========================================
  // 6. PAGINATION
  // =========================================

  const totalTickets = sortedTickets.length;

  const totalPages = Math.max(1, Math.ceil(totalTickets / PAGE_SIZE));

  const currentPage = Math.min(page, totalPages);

  const offset = (currentPage - 1) * PAGE_SIZE;

  const tickets = sortedTickets.slice(offset, offset + PAGE_SIZE);

  // =========================================
  // 7. RENDER
  // =========================================

  return (
    <TicketsPageContent
      heading="My Tickets"
      description="View and track your support requests."
      tickets={tickets}
      totalTickets={totalTickets}
      currentPage={currentPage}
      totalPages={totalPages}
    />
  );
}

export default function TicketsPage({ searchParams }) {
  return (
    <Suspense fallback={<p>Loading tickets...</p>}>
      <TicketsContent searchParams={searchParams} />
    </Suspense>
  );
}
