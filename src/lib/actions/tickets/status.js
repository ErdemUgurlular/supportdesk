"use server";
import pool from "@/lib/db";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { normalizePositiveBigIntId as normalizeTicketId } from "@/lib/validation";
import { canUpdateTicketStatus } from "@/lib/authorization";
import { TICKET_STATUSES as VALID_TICKET_STATUSES } from "@/lib/domain";

export async function updateTicketStatusAction(ticketId, nextStatus) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?flash=error&message=Please%20sign%20in%20first.");
  }

  // Only agents and administrators can change ticket status.
  if (!canUpdateTicketStatus(user)) {
    return {
      type: "error",
      message: "You are not authorized to change ticket status.",
    };
  }

  const normalizedId = normalizeTicketId(ticketId);

  if (!normalizedId) {
    return {
      type: "error",
      message: "Invalid ticket ID.",
    };
  }

  const status = String(nextStatus ?? "")
    .trim()
    .toLowerCase();

  if (!VALID_TICKET_STATUSES.includes(status)) {
    return {
      type: "error",
      message: "Invalid ticket status.",
    };
  }

  try {
    const result = await pool.query(
      `
        UPDATE public.tickets
        SET
          status = $2,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
          AND (
            $3::text = 'admin'
            OR (
              $3::text = 'agent'
              AND assigned_to = $4
            )
          )
        RETURNING
          id::text AS id,
          user_id::text AS user_id,
          assigned_to::text AS assigned_to,
          status
      `,
      [normalizedId, status, user.role, user.id],
    );

    const ticket = result.rows[0];

    if (!ticket) {
      return {
        type: "error",
        message: "Ticket was not found or you are not assigned to this ticket.",
      };
    }

    return {
      type: "success",
      message: "Ticket status updated successfully.",
      status: ticket.status,
    };
  } catch (error) {
    console.error("Update ticket status error:", error);

    return {
      type: "error",
      message: "Something went wrong while updating ticket status.",
    };
  }
}
