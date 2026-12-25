-- Activity is visible to ticket participants. Private text never enters this table.
CREATE TABLE public.ticket_activity (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    ticket_id bigint NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
    event_type text NOT NULL CHECK (event_type IN ('created','assignment','status','report')),
    previous_value text,
    new_value text,
    occurred_at timestamptz NOT NULL DEFAULT statement_timestamp()
);
CREATE INDEX ticket_activity_timeline ON public.ticket_activity(ticket_id, occurred_at DESC, id DESC);

CREATE TABLE public.ticket_notes (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    ticket_id bigint NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
    author_id bigint REFERENCES public.users(id) ON DELETE SET NULL,
    body text NOT NULL CHECK (length(btrim(body)) BETWEEN 1 AND 5000),
    created_at timestamptz NOT NULL DEFAULT statement_timestamp()
);
CREATE INDEX ticket_notes_timeline ON public.ticket_notes(ticket_id, created_at DESC, id DESC);

-- Creation is the only historical event known for tickets predating this migration.
LOCK TABLE public.tickets IN SHARE ROW EXCLUSIVE MODE;
INSERT INTO public.ticket_activity(ticket_id, event_type, occurred_at)
SELECT id, 'created', created_at FROM public.tickets;

CREATE FUNCTION public.record_ticket_activity() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO public.ticket_activity(ticket_id, event_type, occurred_at)
        VALUES (NEW.id, 'created', NEW.created_at);
        RETURN NEW;
    END IF;

    IF OLD.assigned_to IS DISTINCT FROM NEW.assigned_to THEN
        INSERT INTO public.ticket_activity(ticket_id, event_type, previous_value, new_value)
        VALUES (NEW.id, 'assignment',
            (SELECT full_name FROM public.users WHERE id = OLD.assigned_to),
            (SELECT full_name FROM public.users WHERE id = NEW.assigned_to));
    END IF;

    IF OLD.status IS DISTINCT FROM NEW.status THEN
        INSERT INTO public.ticket_activity(ticket_id, event_type, previous_value, new_value)
        VALUES (NEW.id, 'status', OLD.status, NEW.status);
    END IF;

    IF OLD.report_status IS DISTINCT FROM NEW.report_status THEN
        INSERT INTO public.ticket_activity(ticket_id, event_type, new_value)
        VALUES (NEW.id, 'report', NEW.report_status::text);
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER ticket_activity_changes
AFTER INSERT OR UPDATE OF assigned_to, status, report_status ON public.tickets
FOR EACH ROW EXECUTE FUNCTION public.record_ticket_activity();
