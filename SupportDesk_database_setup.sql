-- ============================================================
-- SUPPORTDESK DATABASE SETUP
-- PostgreSQL schema, constraints, indexes, triggers and sample data
--
-- Run this script in pgAdmin's Query Tool while connected to the
-- SupportDesk database.
--
-- Sections 1-6 create the application schema,
-- constraints, indexes and triggers.
--
-- Sections 7 and 8 contain first-admin promotion
-- and sample ticket data.
--
-- Execute the schema sections first.
-- Register and approve an administrator account
-- before inserting optional sample tickets.
--
-- IMPORTANT:
-- 1. Replace the email in Section 7 before running that section.
-- 2. Sections 7 and 8 are intentionally kept separate from the
--    main schema setup so you can skip them when not needed.
-- ============================================================


-- ============================================================
-- 1. USERS TABLE
-- Stores registered accounts, roles and admin approval details.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.users (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(254) NOT NULL,
    password_hash TEXT NOT NULL,

    -- Supported application roles.
    role VARCHAR(20) NOT NULL DEFAULT 'user'
        CONSTRAINT users_role_check
        CHECK (role IN ('user', 'agent', 'admin')),

    -- New registrations remain pending until an admin reviews them.
    account_status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CONSTRAINT users_account_status_check
        CHECK (account_status IN ('pending', 'approved', 'rejected')),

    -- The admin who reviewed this account. NULL means not reviewed
    -- or the reviewing admin was later deleted.
    reviewed_by BIGINT
        REFERENCES public.users(id) ON DELETE SET NULL,

    reviewed_at TIMESTAMPTZ,
    rejection_reason TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT users_name_not_empty
        CHECK (LENGTH(TRIM(full_name)) > 0)
);

-- Enforce case-insensitive email uniqueness:
-- Example: User@Example.com and user@example.com cannot both exist.
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_unique_idx
    ON public.users (LOWER(email));

-- Speeds up the admin screen/query that lists pending registrations.
CREATE INDEX IF NOT EXISTS users_pending_approval_idx
    ON public.users (created_at)
    WHERE account_status = 'pending';


-- ============================================================
-- 2. USER SESSIONS TABLE
-- Stores refresh-token session records associated with users.
-- Deleting a user automatically deletes that user's sessions.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.user_sessions (
    id UUID PRIMARY KEY,

    -- Keep the same BIGINT type as users.id.
    user_id BIGINT NOT NULL
        REFERENCES public.users(id) ON DELETE CASCADE,

    -- Store only the hash of the refresh token, not the raw token.
    refresh_token_hash VARCHAR(64) NOT NULL UNIQUE,

    expires_at TIMESTAMPTZ NOT NULL,
    absolute_expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ DEFAULT NULL,

    -- Tracks when the session was last used for refresh token rotation.
    last_used_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Helps find all sessions belonging to a particular user.
CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id
    ON public.user_sessions(user_id);

-- Helps find expired sessions for cleanup/validation.
CREATE INDEX IF NOT EXISTS idx_user_sessions_expires_at
    ON public.user_sessions(expires_at);

-- Migration: Add last_used_at column if it doesn't exist (for existing databases).
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'user_sessions' AND column_name = 'last_used_at'
    ) THEN
        ALTER TABLE public.user_sessions ADD COLUMN last_used_at TIMESTAMPTZ;
    END IF;
END $$;


-- ============================================================
-- 3. TICKETS TABLE
-- Stores support requests created by users and assigned to agents.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.tickets (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,

    status VARCHAR(20) NOT NULL DEFAULT 'open'
        CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),

    priority VARCHAR(20) NOT NULL DEFAULT 'medium'
        CHECK (priority IN ('low', 'medium', 'high', 'urgent')),

    -- The account that created the ticket.
    -- RESTRICT prevents deleting a user who owns tickets.
    user_id BIGINT NOT NULL
        REFERENCES public.users(id) ON DELETE RESTRICT,

    -- The agent assigned to handle the ticket.
    -- If that account is deleted, the ticket remains unassigned.
    assigned_to BIGINT
        REFERENCES public.users(id) ON DELETE SET NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT tickets_title_not_empty
        CHECK (LENGTH(TRIM(title)) > 0),

    CONSTRAINT tickets_description_not_empty
        CHECK (LENGTH(TRIM(description)) > 0)
);

-- Apply to both new and existing ticket tables.
ALTER TABLE public.tickets
    ADD COLUMN IF NOT EXISTS report_status BOOLEAN NOT NULL DEFAULT FALSE;

-- Indexes for common queries.
CREATE INDEX IF NOT EXISTS idx_tickets_user_id ON public.tickets(user_id);
CREATE INDEX IF NOT EXISTS idx_tickets_assigned_to ON public.tickets(assigned_to);
CREATE INDEX IF NOT EXISTS idx_tickets_status ON public.tickets(status);
CREATE INDEX IF NOT EXISTS idx_tickets_priority ON public.tickets(priority);
CREATE INDEX IF NOT EXISTS idx_tickets_created_at ON public.tickets(created_at);

-- Partial index for finding open/in-progress tickets assigned to an agent.
CREATE INDEX IF NOT EXISTS idx_tickets_agent_active
    ON public.tickets(assigned_to, created_at)
    WHERE status IN ('open', 'in_progress');


-- ============================================================
-- 4. TICKET COMMENTS TABLE
-- Stores chat messages/comments belonging to a ticket.
-- Deleting a ticket deletes its comments.
-- Deleting a comment author is restricted to preserve attribution.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.ticket_comments (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    ticket_id BIGINT NOT NULL
        REFERENCES public.tickets(id) ON DELETE CASCADE,

    user_id BIGINT NOT NULL
        REFERENCES public.users(id) ON DELETE RESTRICT,

    message TEXT NOT NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT ticket_comments_message_not_empty
        CHECK (LENGTH(TRIM(message)) > 0)
);

CREATE INDEX IF NOT EXISTS idx_ticket_comments_ticket_id
    ON public.ticket_comments(ticket_id, created_at);

CREATE INDEX IF NOT EXISTS idx_ticket_comments_user_id
    ON public.ticket_comments(user_id);


-- ============================================================
-- 5. TRIGGERS FOR AUTOMATIC UPDATED_AT
-- ============================================================

-- Trigger function to automatically update the updated_at column.
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Attach trigger to users table.
DROP TRIGGER IF EXISTS trigger_users_updated_at ON public.users;
CREATE TRIGGER trigger_users_updated_at
    BEFORE UPDATE ON public.users
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Attach trigger to tickets table.
DROP TRIGGER IF EXISTS trigger_tickets_updated_at ON public.tickets;
CREATE TRIGGER trigger_tickets_updated_at
    BEFORE UPDATE ON public.tickets
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


-- ============================================================
-- 6. PREVENT UNAPPROVED USERS FROM CREATING TICKETS
-- ============================================================

-- Trigger function: only approved accounts with the user role may create tickets.
CREATE OR REPLACE FUNCTION public.prevent_unapproved_ticket_creation()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.user_id IS NOT NULL THEN
        PERFORM 1
        FROM public.users
        WHERE id = NEW.user_id
          AND role = 'user'
          AND account_status = 'approved';

        IF NOT FOUND THEN
            RAISE EXCEPTION
                'Only approved accounts with the user role can create tickets.'
                USING ERRCODE = '42501';
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_prevent_unapproved_ticket ON public.tickets;
CREATE TRIGGER trigger_prevent_unapproved_ticket
    BEFORE INSERT ON public.tickets
    FOR EACH ROW EXECUTE FUNCTION public.prevent_unapproved_ticket_creation();


-- ============================================================
-- Authentication rate limits. Each identifier has one active window.
CREATE TABLE IF NOT EXISTS public.auth_rate_limits (
    key_hash TEXT PRIMARY KEY,
    attempts INTEGER NOT NULL CHECK (attempts >= 0),
    expires_at TIMESTAMPTZ NOT NULL
);

-- ============================================================
-- 7. FIRST ADMIN PROMOTION (REQUIRED ONCE)
-- ============================================================

-- Replace the email below with your own registered address.
-- This promotes the first account to administrator so you can
-- then manage other accounts through the admin dashboard.
--
-- UPDATE public.users
-- SET role = 'admin',
--     account_status = 'approved',
--     reviewed_at = CURRENT_TIMESTAMP,
--     rejection_reason = NULL
-- WHERE LOWER(email) = LOWER('your-email@example.com')
--   AND account_status = 'pending'
-- RETURNING id, full_name, email, role, account_status;


-- ============================================================
-- 8. OPTIONAL SAMPLE TICKET DATA
-- ============================================================

-- Insert sample tickets only after at least one approved account exists.
-- Replace the user_id values with actual IDs from your database.
--
-- INSERT INTO public.tickets (
--   title, description, priority, status, user_id, assigned_to
-- ) VALUES
--   ('Printer is not working', 'The office printer does not print documents.', 'high', 'open', 1, NULL),
--   ('Cannot access email', 'Outlook displays an authentication error.', 'urgent', 'in_progress', 2, 3),
--   ('Keyboard replacement', 'Several keys are not responding.', 'low', 'resolved', 1, NULL);
