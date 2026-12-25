import "server-only";
import { isValidRole, TICKET_MODE_BY_ROLE } from "@/lib/authorization";
import type { UserRole, TicketMode } from "@/lib/domain";

// List and dashboard queries alias tickets as t. Only fixed SQL fragments
// are interpolated. The caller binds the authenticated ID as parameter 1.
export function ticketScope(
  role: UserRole,
  mode: TicketMode = TICKET_MODE_BY_ROLE[role],
) {
  if (!isValidRole(role) || mode !== TICKET_MODE_BY_ROLE[role])
    throw new Error("Unauthorized");
  switch (mode) {
    case "mine":
      return "t.user_id = $1";
    case "assigned":
      return "t.assigned_to = $1";
    case "all":
      return "TRUE";
  }
}

// Single-ticket queries bind ticket ID, actor ID and role in that order.
// Check access in the same statement as the write.
export const ticketAccessSql = `(
 $3::text = 'admin'
 OR ($3::text = 'agent' AND assigned_to = $2)
 OR ($3::text = 'user' AND user_id = $2)
)`;
