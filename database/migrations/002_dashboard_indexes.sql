-- Match the three dashboard scopes and break ties on ticket ID.
CREATE INDEX IF NOT EXISTS idx_tickets_owner_recent
    ON public.tickets (user_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_tickets_assignee_recent
    ON public.tickets (assigned_to, created_at DESC, id DESC)
    WHERE assigned_to IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_tickets_recent
    ON public.tickets (created_at DESC, id DESC);
