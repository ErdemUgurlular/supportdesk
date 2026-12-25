import {
  VALID_ROLES,
  type AccountStatus,
  type UserRole,
  type TicketMode,
} from "./domain";
export { VALID_ROLES, VALID_ACCOUNT_STATUSES } from "./domain";

type Actor =
  { role: UserRole; account_status?: AccountStatus } | null | undefined;

export const TICKET_MODE_BY_ROLE = Object.freeze({
  user: "mine",
  agent: "assigned",
  admin: "all",
} as const satisfies Record<UserRole, TicketMode>);

export function isValidRole(role: unknown): role is UserRole {
  return VALID_ROLES.some((value) => value === role);
}
export function isApprovedAccountStatus(status: unknown): status is "approved" {
  return status === "approved";
}
export function canAccessProtectedRoutes(user: Actor) {
  return isValidRole(user?.role);
}
export function canCreateTicket(user: Actor) {
  return user?.role === "user" && isApprovedAccountStatus(user.account_status);
}
export function canAccessAdminArea(user: Actor) {
  return user?.role === "admin";
}
export function canUpdateTicketStatus(user: Actor) {
  return user?.role === "agent" || canAccessAdminArea(user);
}

export function canUseInternalNotes(user: Actor) {
  return user?.role === "agent" || canAccessAdminArea(user);
}
