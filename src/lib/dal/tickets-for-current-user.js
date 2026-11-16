import "server-only";

import { getCurrentUser } from "@/lib/auth";
import { getCachedTicketsForIdentity } from "@/lib/dal/cached-tickets";

const modeByRole = {
  user: "mine",
  agent: "assigned",
  admin: "all",
};

function getSingleValue(value) {
  return Array.isArray(value) ? value[0] : value;
}

function normalizeSearch(value) {
  return String(getSingleValue(value) ?? "")
    .trim()
    .slice(0, 100);
}

function normalizeFilter(value) {
  return String(getSingleValue(value) ?? "all")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}

function normalizePage(value) {
  const parsed = Number.parseInt(String(getSingleValue(value) ?? "1"), 10);

  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    return 1;
  }

  return Math.min(parsed, 1000000);
}

export async function getTicketsForCurrentUser(filters = {}) {
  // 1. Authenticate using the current request's session.
  const user = await getCurrentUser();

  if (!user) {
    throw new Error("Unauthorized");
  }

  // 2. Determine the authorized ticket scope.
  const mode = modeByRole[user.role];

  if (!mode) {
    throw new Error("Forbidden");
  }

  // 3. Normalize query filters.
  const search = normalizeSearch(filters.search);
  const status = normalizeFilter(filters.status);
  const priority = normalizeFilter(filters.priority);

  const sort = String(getSingleValue(filters.sort) ?? "newest").trim();

  const page = normalizePage(filters.page);
  const paginate = filters.paginate !== false;

  // 4. Retrieve persistent cached ticket data.
  return getCachedTicketsForIdentity(
    String(user.id),
    user.role,
    mode,
    search,
    status,
    priority,
    sort,
    page,
    paginate,
  );
}
