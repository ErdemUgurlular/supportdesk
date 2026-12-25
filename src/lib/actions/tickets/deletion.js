"use server";
import pool from "@/lib/db";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { normalizePositiveBigIntId as normalizeTicketId } from "@/lib/validation";
import { canAccessAdminArea } from "@/lib/authorization";

export async function deleteTicketAction(ticketId) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  // Never rely on the visibility of the delete button.
  // Enforce authorization inside the server action.
  if (!canAccessAdminArea(user)) {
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

  redirect("/tickets?flash=success&message=Ticket%20deleted%20successfully.");
}
