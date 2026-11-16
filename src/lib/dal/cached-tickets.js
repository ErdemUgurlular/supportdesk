import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { getTickets } from "@/lib/tickets";

export async function getCachedTicketsForIdentity(
  userId,
  role,
  mode,
  search = "",
  status = "all",
  priority = "all",
  sort = "newest",
  page = 1,
  paginate = true,
) {
  "use cache";

  // Revalidate ticket data periodically.
  cacheLife("minutes");

  // Global invalidation + user-specific invalidation.
  cacheTag("tickets", `tickets:${userId}`);

  return getTickets({
    userId,
    role,
    mode,
    search,
    status,
    priority,
    sort,
    page,
    paginate,
  });
}
