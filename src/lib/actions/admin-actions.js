"use server";

import { updateTag } from "next/cache";

import pool from "@/lib/db";
import { canAccessAdminArea, VALID_ROLES } from "@/lib/authorization";

import { getCurrentUserData } from "@/lib/dal/dashboard";

import {
  getCachedAdminUsers,
  getCachedAdminUserStats,
} from "@/lib/admin-users";

// =========================================
// CONSTANTS
// =========================================

const ALLOWED_STATUSES = ["approved", "rejected"];

// All administrator privilege-changing actions use
// the same transaction-level advisory lock.
const ADMIN_LOCK_ID = 73190421;

// =========================================
// ADMIN AUTHORIZATION
// =========================================

async function requireAdmin() {
  const currentUser = await getCurrentUserData();

  if (!canAccessAdminArea(currentUser)) {
    throw new Error("You are not authorized to perform this action.");
  }

  return currentUser;
}

// =========================================
// VALIDATE USER ID
// =========================================

function validateUserId(value) {
  let id;

  try {
    id = BigInt(value);
  } catch {
    throw new Error("Invalid user ID.");
  }

  if (id <= 0n || id > 9223372036854775807n) {
    throw new Error("Invalid user ID.");
  }

  return id.toString();
}

// =========================================
// CACHE INVALIDATION
// =========================================

function invalidateUserManagement(userId) {
  // Refresh the administrator's user list and statistics.
  updateTag("admin-users");

  // Refresh the affected user's cached profile and dashboard.
  updateTag(`user:${userId}`);
  updateTag("users");
  updateTag("tickets");
  updateTag("ticket-reports");
}

// =========================================
// GET ADMIN USERS
// =========================================

export async function getAdminUsersData(filters = {}) {
  await requireAdmin();

  return getCachedAdminUsers({
    search: filters.search ?? "",
    role: filters.role ?? "all",
    status: filters.status ?? "all",
    page: filters.page ?? 1,
    limit: 10,
  });
}

// =========================================
// GET ADMIN USER STATISTICS
// =========================================

export async function getAdminUserStatsData() {
  await requireAdmin();

  return getCachedAdminUserStats();
}

// =========================================
// UPDATE ACCOUNT STATUS
// =========================================

export async function updateAccountStatus(userId, status) {
  const admin = await requireAdmin();

  const id = validateUserId(userId);

  if (!ALLOWED_STATUSES.includes(status)) {
    throw new Error("Invalid account status.");
  }

  const client = await pool.connect();

  let changed = false;

  try {
    await client.query("BEGIN");

    // Serialize administrator privilege changes.
    await client.query("SELECT pg_advisory_xact_lock($1)", [ADMIN_LOCK_ID]);

    const result = await client.query(
      `
        SELECT
          id,
          role,
          account_status
        FROM public.users
        WHERE id = $1
        FOR UPDATE
      `,
      [id],
    );

    const target = result.rows[0];

    if (!target) {
      throw new Error("User not found.");
    }

    if (String(target.id) === String(admin.id)) {
      throw new Error("You cannot change your own account status.");
    }

    // No database changes are necessary.
    if (target.account_status === status) {
      await client.query("COMMIT");

      return {
        success: true,
        changed: false,
        message: "The account already has this status.",
      };
    }

    // Administrator accounts cannot be approved/rejected here.
    if (target.role === "admin") {
      throw new Error("Administrator account status cannot be changed here.");
    }

    // Rejection is only available for pending accounts.
    if (status === "rejected" && target.account_status !== "pending") {
      throw new Error("Only pending accounts can be rejected.");
    }

    // Approval is available for pending and rejected accounts.
    if (
      status === "approved" &&
      !["pending", "rejected"].includes(target.account_status)
    ) {
      throw new Error("This account cannot be approved.");
    }

    await client.query(
      `
        UPDATE public.users
        SET account_status = $1
        WHERE id = $2
      `,
      [status, id],
    );

    // Invalidate all existing sessions after a status change.
    await client.query(
      `
        UPDATE public.user_sessions
        SET revoked_at = CURRENT_TIMESTAMP
        WHERE user_id = $1
          AND revoked_at IS NULL
      `,
      [id],
    );

    await client.query("COMMIT");

    changed = true;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }

  if (changed) {
    invalidateUserManagement(id);
  }

  return {
    success: true,
    changed,
    message: `Account ${status} successfully.`,
  };
}

// =========================================
// UPDATE USER ROLE
// =========================================

export async function updateUserRole(userId, role) {
  const admin = await requireAdmin();

  const id = validateUserId(userId);

  if (!VALID_ROLES.includes(role)) {
    throw new Error("Invalid user role.");
  }

  const client = await pool.connect();

  let changed = false;

  try {
    await client.query("BEGIN");

    // Serialize role changes to protect the last admin.
    await client.query("SELECT pg_advisory_xact_lock($1)", [ADMIN_LOCK_ID]);

    const result = await client.query(
      `
        SELECT
          id,
          role,
          account_status
        FROM public.users
        WHERE id = $1
        FOR UPDATE
      `,
      [id],
    );

    const target = result.rows[0];

    if (!target) {
      throw new Error("User not found.");
    }

    if (String(target.id) === String(admin.id)) {
      throw new Error("You cannot change your own role.");
    }

    if (target.account_status !== "approved") {
      throw new Error("Only approved users can have their role changed.");
    }

    if (target.role === role) {
      await client.query("COMMIT");

      return {
        success: true,
        changed: false,
        message: "The user already has this role.",
      };
    }

    // Prevent removal of the last approved administrator.
    if (target.role === "admin" && role !== "admin") {
      const adminsResult = await client.query(
        `
          SELECT COUNT(*)::int AS total
          FROM public.users
          WHERE role = 'admin'
            AND account_status = 'approved'
        `,
      );

      if (adminsResult.rows[0].total <= 1) {
        throw new Error("You cannot demote the last approved administrator.");
      }
    }

    await client.query(
      `
        UPDATE public.users
        SET role = $1
        WHERE id = $2
      `,
      [role, id],
    );

    // Role permissions changed, so invalidate existing sessions.
    await client.query(
      `
        UPDATE public.user_sessions
        SET revoked_at = CURRENT_TIMESTAMP
        WHERE user_id = $1
          AND revoked_at IS NULL
      `,
      [id],
    );

    await client.query("COMMIT");

    changed = true;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }

  if (changed) {
    invalidateUserManagement(id);
  }

  return {
    success: true,
    changed,
    message: "User role updated successfully.",
  };
}

// =========================================
// DELETE USER
// =========================================

export async function deleteUser(userId) {
  const admin = await requireAdmin();

  const id = validateUserId(userId);

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Serialize administrator privilege changes.
    await client.query("SELECT pg_advisory_xact_lock($1)", [ADMIN_LOCK_ID]);

    const result = await client.query(
      `
        SELECT
          id,
          full_name,
          role,
          account_status
        FROM public.users
        WHERE id = $1
        FOR UPDATE
      `,
      [id],
    );

    const target = result.rows[0];

    if (!target) {
      throw new Error("User not found.");
    }

    // An administrator cannot delete their own account.
    if (String(target.id) === String(admin.id)) {
      throw new Error("You cannot delete your own account.");
    }

    // Protect the last approved administrator.
    if (target.role === "admin" && target.account_status === "approved") {
      const adminsResult = await client.query(
        `
          SELECT COUNT(*)::int AS total
          FROM public.users
          WHERE role = 'admin'
            AND account_status = 'approved'
        `,
      );

      if (adminsResult.rows[0].total <= 1) {
        throw new Error("You cannot delete the last approved administrator.");
      }
    }

    // Delete all existing sessions.
    await client.query(
      `
        DELETE FROM public.user_sessions
        WHERE user_id = $1
      `,
      [id],
    );

    // Delete the account.
    await client.query(
      `
        DELETE FROM public.users
        WHERE id = $1
      `,
      [id],
    );

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");

    // A referencing record may prevent user deletion.
    if (error.code === "23503") {
      throw new Error(
        "This user has related records that must be reassigned or handled before deletion.",
      );
    }

    throw error;
  } finally {
    client.release();
  }

  // Invalidate user-management and affected user caches.
  invalidateUserManagement(id);

  return {
    success: true,
    message: "User deleted successfully.",
  };
}
