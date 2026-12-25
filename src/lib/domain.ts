export const VALID_ROLES = Object.freeze(["user", "agent", "admin"] as const);
export const VALID_ACCOUNT_STATUSES = Object.freeze([
  "pending",
  "approved",
  "rejected",
] as const);
export const TICKET_STATUSES = Object.freeze([
  "open",
  "in_progress",
  "resolved",
  "closed",
] as const);
export const TICKET_PRIORITIES = Object.freeze([
  "low",
  "medium",
  "high",
  "urgent",
] as const);

export type UserRole = (typeof VALID_ROLES)[number];
export type AccountStatus = (typeof VALID_ACCOUNT_STATUSES)[number];
export type TicketStatus = (typeof TICKET_STATUSES)[number];
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];
export type TicketMode = "mine" | "assigned" | "all";

export interface TicketPreview {
  id: string;
  title: string;
  description: string;
  priority: TicketPriority;
  status: TicketStatus;
  createdAt: Date;
  updatedAt: Date;
  assignedTo: { name: string } | null;
}
export interface TicketCounts {
  total: number;
  open: number;
  inProgress: number;
  resolved: number;
  closed: number;
}
