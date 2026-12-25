"use server";
import pool from "@/lib/db";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { normalizePositiveBigIntId as normalizeTicketId } from "@/lib/validation";
import { detectXSS } from "@/lib/security.server";
import { ticketAccessSql } from "@/lib/dal/ticket-scope";

export async function addTicketCommentAction(ticketId, prevState, formData) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  const normalizedId = normalizeTicketId(ticketId);

  if (!normalizedId) {
    return {
      message: "Invalid ticket.",
      type: "error",
    };
  }

  const message = String(formData.get("message") ?? "").trim();

  if (!message) {
    return {
      message: "Please enter a message.",
      type: "error",
    };
  }

  // XSS detection - throw error to stop form submission completely
  const messageXSS = detectXSS(message);
  if (messageXSS) {
    throw new Error(messageXSS);
  }

  if (message.length > 5000) {
    return {
      message: "Your message cannot exceed 5000 characters.",
      type: "error",
    };
  }

  try {
    // Check authorization and insert the comment in one
    // PostgreSQL statement. The ticket row is locked while
    // the comment is inserted.
    const result = await pool.query(
      `
        WITH permitted_ticket AS (
          SELECT id
          FROM public.tickets

          WHERE id = $1

            AND ${ticketAccessSql}

          FOR UPDATE
        ),

        inserted_comment AS (
          INSERT INTO public.ticket_comments (
            ticket_id,
            user_id,
            message
          )

          SELECT
            id,
            $2,
            $4

          FROM permitted_ticket

          RETURNING ticket_id
        )

        UPDATE public.tickets AS t

        SET updated_at = CURRENT_TIMESTAMP

        FROM inserted_comment AS c

        WHERE t.id = c.ticket_id

        RETURNING
          t.user_id::text AS user_id,
          t.assigned_to::text AS assigned_to
      `,
      [normalizedId, user.id, user.role, message],
    );

    if (!result.rows[0]) {
      return {
        message: "Ticket not found or you don't have permission to reply.",
        type: "error",
      };
    }

    return {
      message: "Message sent successfully.",
      type: "success",
    };
  } catch (error) {
    console.error("Ticket comment error:", error);

    return {
      message: "Unable to send your message. Please try again.",
      type: "error",
    };
  }
}
