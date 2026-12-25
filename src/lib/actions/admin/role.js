"use server";
import pool from "@/lib/db";
import { isValidRole } from "@/lib/authorization";
import { ADMIN_LOCK_ID, validateUserId, requireAdmin } from "./guards";

export async function updateUserRole(userId, role) {
  const admin = await requireAdmin();

  const id = validateUserId(userId);

  if (!isValidRole(role)) {
    throw new Error("Invalid user role.");
  }

  const client = await pool.connect();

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
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }

  return {
    success: true,
    changed: true,
    message: "User role updated successfully.",
  };
}
