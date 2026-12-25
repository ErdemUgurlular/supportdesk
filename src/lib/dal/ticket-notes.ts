import "server-only";
import pool from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { canUseInternalNotes } from "@/lib/authorization";

// Recheck the live account and assignment in the statement that touches private data.
const staffScope = `FROM public.tickets t JOIN public.users actor ON actor.id = $2
 WHERE t.id = $1 AND actor.account_status = 'approved'
 AND (actor.role = 'admin' OR (actor.role = 'agent' AND t.assigned_to = actor.id))`;

export async function getInternalNotes(ticketId: string) {
  const user = await getCurrentUser();
  if (!user || !canUseInternalNotes(user)) return [];
  const result = await pool.query<{
    id: string;
    body: string;
    author: string | null;
    created_at: Date;
  }>(
    `
 SELECT n.id,n.body,u.full_name AS author,n.created_at
 FROM public.ticket_notes n LEFT JOIN public.users u ON u.id=n.author_id
 WHERE n.ticket_id IN (SELECT t.id ${staffScope})
 ORDER BY n.created_at DESC,n.id DESC`,
    [ticketId, user.id],
  );
  return result.rows;
}

export async function insertInternalNote(ticketId: string, body: string) {
  const user = await getCurrentUser();
  if (!user || !canUseInternalNotes(user)) return false;
  const result = await pool.query(
    `
 WITH allowed AS (SELECT t.id ${staffScope} FOR UPDATE OF t FOR SHARE OF actor)
 INSERT INTO public.ticket_notes(ticket_id,author_id,body)
 SELECT id,$2,$3 FROM allowed`,
    [ticketId, user.id, body],
  );
  return result.rowCount === 1;
}
