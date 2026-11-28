// =========================================
// AUTHORIZATION CONSTANTS
// =========================================

export const VALID_ROLES = Object.freeze(["user", "agent", "admin"]);

export const VALID_ACCOUNT_STATUSES = Object.freeze([
  "pending",
  "approved",
  "rejected",
]);

// =========================================
// ROLE VALIDATION
// =========================================

export function isValidRole(role) {
  return VALID_ROLES.includes(role);
}

export function canAccessProtectedRoutes(user) {
  return Boolean(user && isValidRole(user.role));
}

export function canAccessAdminArea(user) {
  return canAccessProtectedRoutes(user) && user.role === "admin";
}

// =========================================
// ACCOUNT STATUS VALIDATION
// =========================================

export function isApprovedAccountStatus(status) {
  return status === "approved";
}
