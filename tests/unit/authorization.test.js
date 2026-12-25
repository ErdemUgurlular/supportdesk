import { describe, expect, it } from "vitest";

import {
  VALID_ACCOUNT_STATUSES,
  VALID_ROLES,
  canAccessAdminArea,
  canCreateTicket,
  canUpdateTicketStatus,
  canAccessProtectedRoutes,
  isApprovedAccountStatus,
  isValidRole,
} from "../../src/lib/authorization";

describe("role validation", () => {
  it("exposes the three supported application roles", () => {
    expect(VALID_ROLES).toEqual(["user", "agent", "admin"]);
  });

  it.each(["user", "agent", "admin"])("accepts the %s role", (role) => {
    expect(isValidRole(role)).toBe(true);
    expect(canAccessProtectedRoutes({ id: "1", role })).toBe(true);
  });

  it.each(["guest", "moderator", "Admin", "", null, undefined, 1])(
    "rejects invalid role value %s",
    (role) => {
      expect(isValidRole(role)).toBe(false);
      expect(canAccessProtectedRoutes({ id: "1", role })).toBe(false);
    },
  );

  it("does not grant protected access without a user", () => {
    expect(canAccessProtectedRoutes(null)).toBe(false);
    expect(canAccessProtectedRoutes(undefined)).toBe(false);
  });

  it("allows only administrators into the admin area", () => {
    expect(canAccessAdminArea({ id: "1", role: "admin" })).toBe(true);
    expect(canAccessAdminArea({ id: "2", role: "agent" })).toBe(false);
    expect(canAccessAdminArea({ id: "3", role: "user" })).toBe(false);
    expect(canAccessAdminArea(null)).toBe(false);
  });
});

describe("account status validation", () => {
  it("exposes the supported account statuses", () => {
    expect(VALID_ACCOUNT_STATUSES).toEqual(["pending", "approved", "rejected"]);
  });

  it("accepts only approved accounts", () => {
    expect(isApprovedAccountStatus("approved")).toBe(true);
    expect(isApprovedAccountStatus("pending")).toBe(false);
    expect(isApprovedAccountStatus("rejected")).toBe(false);
    expect(isApprovedAccountStatus("APPROVED")).toBe(false);
    expect(isApprovedAccountStatus(null)).toBe(false);
    expect(isApprovedAccountStatus(undefined)).toBe(false);
  });
});

describe("ticket permissions", () => {
  it.each([
    ["user", true, false],
    ["agent", false, true],
    ["admin", false, true],
    ["unknown", false, false],
  ])("checks ticket capabilities for %s", (role, create, update) => {
    expect(canCreateTicket({ role, account_status: "approved" })).toBe(create);
    expect(canCreateTicket({ role, account_status: "pending" })).toBe(false);
    expect(canUpdateTicketStatus({ role })).toBe(update);
  });
});
