import "server-only";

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
