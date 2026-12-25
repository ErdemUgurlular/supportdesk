"use server";
import pool from "@/lib/db";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { normalizePositiveBigIntId as normalizeTicketId } from "@/lib/validation";
import { canAccessAdminArea } from "@/lib/authorization";
import { ticketAccessSql } from "@/lib/dal/ticket-scope";

export async function reportTicketAction(ticketId) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?flash=error&message=Please%20sign%20in%20first.");
  }

  const normalizedId = normalizeTicketId(ticketId);

  if (!normalizedId) {
    return {
      message: "Invalid ticket.",
      type: "error",
    };
  }

  try {
    const result = await pool.query(
      `
        WITH permitted_ticket AS (
          SELECT
            id,
            user_id,
            assigned_to,
            report_status
          FROM public.tickets

          WHERE id = $1

            AND ${ticketAccessSql}
        ),

        updated_ticket AS (
          UPDATE public.tickets AS t

          SET
            report_status = TRUE,
            updated_at = CURRENT_TIMESTAMP

          FROM permitted_ticket AS p

          WHERE t.id = p.id
            AND p.report_status = FALSE

          RETURNING
            t.id,
            t.user_id,
            t.assigned_to
        )

        SELECT
          p.id,
          p.report_status,
          (u.id IS NOT NULL) AS newly_reported,
          COALESCE(u.user_id, p.user_id)::text AS user_id,
          COALESCE(u.assigned_to, p.assigned_to)::text
            AS assigned_to

        FROM permitted_ticket p

        LEFT JOIN updated_ticket u
          ON u.id = p.id
      `,
      [normalizedId, user.id, user.role],
    );

    const ticket = result.rows[0];

    if (!ticket) {
      return {
        message: "Ticket not found or you don't have permission to report it.",
        type: "error",
      };
    }

    if (ticket.report_status && !ticket.newly_reported) {
      return {
        message: "This ticket has already been reported.",
        type: "success",
      };
    }

    return {
      message:
        "Ticket reported successfully. Administrators can now review it.",
      type: "success",
    };
  } catch (error) {
    console.error("Ticket reporting error:", error);

    return {
      message: "Unable to report this ticket. Please try again.",
      type: "error",
    };
  }
}

export async function unreportTicketAction(ticketId) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?flash=error&message=Please%20sign%20in%20first.");
  }

  if (!canAccessAdminArea(user)) {
    return {
      type: "error",
      message: "You are not authorized to perform this action.",
    };
  }

  const normalizedId = normalizeTicketId(ticketId);

  if (!normalizedId) {
    return {
      type: "error",
      message: "Invalid ticket ID.",
    };
  }

  try {
    const result = await pool.query(
      `
        UPDATE public.tickets
        SET report_status = FALSE
        WHERE id = $1
          AND report_status = TRUE
        RETURNING
          id::text AS id,
          user_id::text AS user_id,
          assigned_to::text AS assigned_to
      `,
      [normalizedId],
    );

    const ticket = result.rows[0];

    if (!ticket) {
      return {
        type: "error",
        message: "Ticket was not found or is no longer reported.",
      };
    }

    return {
      type: "success",
      message: "Ticket has been removed from reported tickets.",
    };
  } catch (error) {
    console.error("Unreport ticket error:", error);

    return {
      type: "error",
      message: "Something went wrong while updating the report status.",
    };
  }
}
