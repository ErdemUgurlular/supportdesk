"use server";
import pool from "@/lib/db";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { normalizePositiveBigIntId as normalizeTicketId } from "@/lib/validation";
import { canAccessAdminArea } from "@/lib/authorization";

export async function assignTicketAction(ticketId, prevState, formData) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?flash=error&message=Please%20sign%20in%20first.");
  }

  // Only administrators may assign tickets.
  if (!canAccessAdminArea(user)) {
    return {
      message: "You are not authorized to assign tickets.",
      type: "error",
    };
  }

  const normalizedId = normalizeTicketId(ticketId);

  if (!normalizedId) {
    return {
      message: "Invalid ticket.",
      type: "error",
    };
  }

  const assignedAgentValue = String(formData.get("assignedTo") ?? "").trim();

  // An empty value means the ticket should become unassigned.
  const assignedAgentId =
    assignedAgentValue === "" ? null : normalizeTicketId(assignedAgentValue);

  if (assignedAgentValue !== "" && !assignedAgentId) {
    return {
      message: "Invalid agent selection.",
      type: "error",
    };
  }

  let client;
  let transactionStarted = false;

  try {
    client = await pool.connect();

    await client.query("BEGIN");
    transactionStarted = true;

    // Lock the ticket while changing its assignment.
    const ticketResult = await client.query(
      `
        SELECT
          id,
          user_id::text AS user_id,
          assigned_to::text AS assigned_to
        FROM public.tickets
        WHERE id = $1
        FOR UPDATE
      `,
      [normalizedId],
    );

    const ticket = ticketResult.rows[0];

    if (!ticket) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return {
        message: "Ticket not found.",
        type: "error",
      };
    }

    // Verify that the selected user is an approved agent.
    if (assignedAgentId !== null) {
      const agentResult = await client.query(
        `
          SELECT id
          FROM public.users
          WHERE id = $1
            AND role = 'agent'
            AND account_status = 'approved'
          FOR SHARE
        `,
        [assignedAgentId],
      );

      if (!agentResult.rows[0]) {
        await client.query("ROLLBACK");
        transactionStarted = false;

        return {
          message: "The selected agent is not available.",
          type: "error",
        };
      }
    }

    // Update the assignment and ticket timestamp.
    await client.query(
      `
        UPDATE public.tickets
        SET
          assigned_to = $2,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
      `,
      [normalizedId, assignedAgentId],
    );

    await client.query("COMMIT");
    transactionStarted = false;

    return {
      message: assignedAgentId
        ? "Ticket assigned successfully."
        : "Ticket assignment removed successfully.",
      type: "success",
    };
  } catch (error) {
    if (client && transactionStarted) {
      await client.query("ROLLBACK");
    }

    console.error("Ticket assignment error:", error);

    return {
      message: "Unable to update ticket assignment.",
      type: "error",
    };
  } finally {
    client?.release();
  }
}
