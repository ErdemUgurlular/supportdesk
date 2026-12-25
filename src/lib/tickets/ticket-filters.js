import { TICKET_STATUSES, TICKET_PRIORITIES } from "../domain";
const PAGE_SIZE = 10;

const VALID_STATUSES = ["all", ...TICKET_STATUSES];

const VALID_PRIORITIES = ["all", ...TICKET_PRIORITIES];

const VALID_SORTS = ["newest", "oldest", "priorityHigh", "priorityLow"];

const PRIORITY_RANK = {
  low: 1,
  medium: 2,
  high: 3,
  urgent: 4,
};

// =========================================
// NORMALIZATION HELPERS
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

function normalizeDate(value) {
  const timestamp = new Date(value ?? 0).getTime();

  return Number.isFinite(timestamp) ? timestamp : 0;
}

// =========================================
// FILTER TICKETS
// =========================================

function filterTickets(tickets, { search, status, priority }) {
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
      ticket.createdBy?.name,
      ticket.assignedTo?.name,
      ticket.creator_name,
      ticket.assignee_name,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    const matchesSearch =
      !search || searchableText.includes(search.toLowerCase());

    return matchesStatus && matchesPriority && matchesSearch;
  });
}

// =========================================
// SORT TICKETS
// =========================================

function sortTickets(tickets, sort) {
  return [...tickets].sort((a, b) => {
    const dateA = normalizeDate(a.createdAt ?? a.created_at);
    const dateB = normalizeDate(b.createdAt ?? b.created_at);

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
// MAIN REUSABLE FILTER FUNCTION
// =========================================

export async function getFilteredTickets(
  tickets,
  searchParams,
  pageSize = PAGE_SIZE,
) {
  const params = await searchParams;

  // Search
  const search = String(getSingleValue(params?.search) ?? "")
    .trim()
    .slice(0, 100);

  // Status
  const requestedStatus = normalizeStatus(
    getSingleValue(params?.status) ?? "all",
  );

  const status = VALID_STATUSES.includes(requestedStatus)
    ? requestedStatus
    : "all";

  // Priority
  const requestedPriority = normalizeStatus(
    getSingleValue(params?.priority) ?? "all",
  );

  const priority = VALID_PRIORITIES.includes(requestedPriority)
    ? requestedPriority
    : "all";

  // Sorting
  const requestedSort = String(getSingleValue(params?.sort) ?? "newest").trim();

  const sort = VALID_SORTS.includes(requestedSort) ? requestedSort : "newest";

  // Pagination
  const requestedPage = Number(getSingleValue(params?.page) ?? 1);

  const page =
    Number.isSafeInteger(requestedPage) && requestedPage > 0
      ? Math.min(requestedPage, 1000000)
      : 1;

  // Filter and sort
  const filteredTickets = filterTickets(tickets, {
    search,
    status,
    priority,
  });

  const sortedTickets = sortTickets(filteredTickets, sort);

  // Calculate pagination
  const totalTickets = sortedTickets.length;

  const totalPages = Math.max(1, Math.ceil(totalTickets / pageSize));

  const currentPage = Math.min(page, totalPages);

  const offset = (currentPage - 1) * pageSize;

  const paginatedTickets = sortedTickets.slice(offset, offset + pageSize);

  return {
    tickets: paginatedTickets,
    totalTickets,
    currentPage,
    totalPages,

    // Useful if you later want to display active filters.
    filters: {
      search,
      status,
      priority,
      sort,
    },
  };
}
