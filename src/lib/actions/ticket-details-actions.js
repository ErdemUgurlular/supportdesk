"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";

import pool from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { normalizePositiveBigIntId as normalizeTicketId } from "@/lib/validation";
import { detectXSS } from "@/lib/security.server";

// =========================================
// CACHE INVALIDATION
// =========================================

function invalidateTicketCaches(ticketId, ...relatedTickets) {
  updateTag("tickets");
  updateTag(`ticket:${ticketId}`);
  updateTag(`ticket-comments:${ticketId}`);
  updateTag("ticket-reports");

  // Collect all affected users without duplicate invalidations.
  const affectedUserIds = new Set();

  for (const ticket of relatedTickets) {
    if (ticket?.user_id) {
      affectedUserIds.add(String(ticket.user_id));
    }

    if (ticket?.assigned_to) {
      affectedUserIds.add(String(ticket.assigned_to));
    }
  }

  // Invalidate ticket lists for the owner and affected agents.
  for (const userId of affectedUserIds) {
    updateTag(`tickets:${userId}`);
  }
}

// =========================================
// ADD TICKET COMMENT
// =========================================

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

            AND (
              $3::text = 'admin'

              OR (
                $3::text = 'agent'
                AND assigned_to = $2
              )

              OR (
                $3::text = 'user'
                AND user_id = $2
              )
            )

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

    // Invalidate cached comments and ticket lists.
    invalidateTicketCaches(normalizedId, result.rows[0]);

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

// =========================================
// DELETE TICKET (ADMIN ONLY)
// =========================================

export async function deleteTicketAction(ticketId) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  // Never rely on the visibility of the delete button.
  // Enforce authorization inside the server action.
  if (user.role !== "admin") {
    redirect("/tickets");
  }

  const normalizedId = normalizeTicketId(ticketId);

  if (!normalizedId) {
    redirect("/tickets");
  }

  const result = await pool.query(
    `
      DELETE FROM public.tickets

      WHERE id = $1

      RETURNING
        user_id::text AS user_id,
        assigned_to::text AS assigned_to
    `,
    [normalizedId],
  );

  const deletedTicket = result.rows[0];

  if (!deletedTicket) {
    redirect("/tickets?flash=error&message=Ticket%20not%20found.");
  }

  // ticket_comments are automatically deleted because
  // ticket_comments.ticket_id uses ON DELETE CASCADE.
  invalidateTicketCaches(normalizedId, deletedTicket);

  redirect("/tickets?flash=success&message=Ticket%20deleted%20successfully.");
}

// =========================================
// ASSIGN TICKET TO AGENT (ADMIN ONLY)
// =========================================

export async function assignTicketAction(ticketId, prevState, formData) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?flash=error&message=Please%20sign%20in%20first.");
  }

  // Only administrators may assign tickets.
  if (user.role !== "admin") {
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
    const updateResult = await client.query(
      `
        UPDATE public.tickets
        SET
          assigned_to = $2,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
        RETURNING assigned_to::text AS assigned_to
      `,
      [normalizedId, assignedAgentId],
    );

    await client.query("COMMIT");
    transactionStarted = false;

    const updatedTicket = updateResult.rows[0];

    // =====================================
    // CACHE INVALIDATION
    // =====================================

    invalidateTicketCaches(normalizedId, ticket, {
      assigned_to: updatedTicket.assigned_to,
    });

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

            AND (
              $3::text = 'admin'

              OR (
                $3::text = 'agent'
                AND assigned_to = $2
              )

              OR (
                $3::text = 'user'
                AND user_id = $2
              )
            )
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

    // =====================================
    // CACHE INVALIDATION
    // =====================================

    invalidateTicketCaches(normalizedId, ticket);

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

  if (user.role !== "admin") {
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

    // Invalidate cached reported tickets and ticket-related data.
    invalidateTicketCaches(normalizedId, ticket);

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

const VALID_TICKET_STATUSES = ["open", "in_progress", "resolved", "closed"];

export async function updateTicketStatusAction(ticketId, nextStatus) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?flash=error&message=Please%20sign%20in%20first.");
  }

  // Only agents and administrators can change ticket status.
  if (!["agent", "admin"].includes(user.role)) {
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

    // Invalidate all related ticket caches.
    invalidateTicketCaches(normalizedId, ticket);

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
