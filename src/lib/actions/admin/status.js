"use server";
import pool from "@/lib/db";
import { ADMIN_LOCK_ID, validateUserId, requireAdmin } from "./guards";

export async function updateAccountStatus(userId, status) {
  const admin = await requireAdmin();

  const id = validateUserId(userId);

  if (!["approved", "rejected"].includes(status)) {
    throw new Error("Invalid account status.");
  }

  const client = await pool.connect();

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
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }

  return {
    success: true,
    changed: true,
    message: `Account ${status} successfully.`,
  };
}
