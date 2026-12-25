"use server";
import pool from "@/lib/db";
import { ADMIN_LOCK_ID, validateUserId, requireAdmin } from "./guards";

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

  return {
    success: true,
    message: "User deleted successfully.",
  };
}
