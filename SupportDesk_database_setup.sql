-- ============================================================
-- SUPPORTDESK DATABASE SETUP
-- PostgreSQL schema, constraints, indexes, triggers and sample data
--
-- Run this script in pgAdmin's Query Tool while connected to the
-- SupportDesk database.
--
-- Sections 1-8 create the application schema,
-- constraints, indexes and triggers.
--
-- Section 9 contains optional first-admin promotion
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

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Helps find all sessions belonging to a particular user.
CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id
    ON public.user_sessions(user_id);

-- Helps find expired sessions for cleanup/validation.
CREATE INDEX IF NOT EXISTS idx_user_sessions_expires_at
    ON public.user_sessions(expires_at);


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

    CONSTRAINT comments_message_not_empty
        CHECK (LENGTH(TRIM(message)) > 0)
);


-- ============================================================
-- 5. INDEXES
-- Indexes help common ticket lists and ticket-comment lookups.
-- ============================================================

CREATE INDEX IF NOT EXISTS tickets_user_id_idx
    ON public.tickets(user_id);

CREATE INDEX IF NOT EXISTS tickets_assigned_to_idx
    ON public.tickets(assigned_to);

CREATE INDEX IF NOT EXISTS tickets_status_idx
    ON public.tickets(status);

CREATE INDEX IF NOT EXISTS tickets_created_at_idx
    ON public.tickets(created_at DESC);

-- Supports loading a ticket's comments in chronological order.
CREATE INDEX IF NOT EXISTS comments_ticket_created_idx
    ON public.ticket_comments(ticket_id, created_at);

-- =========================================
-- 6.ADD TICKET REPORT STATUS
-- =========================================

ALTER TABLE public.tickets
ADD COLUMN IF NOT EXISTS report_status BOOLEAN
NOT NULL DEFAULT FALSE;

-- Index for retrieving reported tickets efficiently.
CREATE INDEX IF NOT EXISTS tickets_report_status_idx
ON public.tickets(report_status, updated_at DESC);

-- =========================================
-- AUTHENTICATION RATE LIMITING
-- =========================================

CREATE TABLE IF NOT EXISTS public.auth_rate_limits (
    key_hash VARCHAR(64) PRIMARY KEY,

    attempts INTEGER NOT NULL DEFAULT 1
        CHECK (attempts > 0),

    expires_at TIMESTAMPTZ NOT NULL
);

-- Supports efficient removal of expired counters.
CREATE INDEX IF NOT EXISTS auth_rate_limits_expires_at_idx
ON public.auth_rate_limits (expires_at);

-- ============================================================
-- 7. AUTOMATIC updated_at TRIGGER
-- Updates updated_at whenever a user or ticket row is modified.
-- ============================================================

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$;

-- Recreate the users trigger safely so rerunning the script
-- does not create duplicate triggers.
DROP TRIGGER IF EXISTS users_updated_at_trigger ON public.users;

CREATE TRIGGER users_updated_at_trigger
BEFORE UPDATE ON public.users
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

-- Same automatic timestamp behavior for tickets.
DROP TRIGGER IF EXISTS tickets_updated_at_trigger ON public.tickets;

CREATE TRIGGER tickets_updated_at_trigger
BEFORE UPDATE ON public.tickets
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();


-- ============================================================
-- 8. PREVENT UNAPPROVED USERS FROM CREATING TICKETS
-- The database enforces this rule even if an application check
-- is accidentally missed.
-- ============================================================

CREATE OR REPLACE FUNCTION public.check_ticket_owner_approval()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    user_status VARCHAR(20);
BEGIN
    -- Read the approval status of the account creating the ticket.
    SELECT account_status
    INTO user_status
    FROM public.users
    WHERE id = NEW.user_id;

    -- Reject the insert unless the owner is approved.
    IF user_status IS DISTINCT FROM 'approved' THEN
        RAISE EXCEPTION
            'Only approved users can create tickets.'
            USING ERRCODE = '42501';
    END IF;

    RETURN NEW;
END;
$$;

-- Recreate the trigger safely.
DROP TRIGGER IF EXISTS tickets_require_approved_user
    ON public.tickets;

CREATE TRIGGER tickets_require_approved_user
BEFORE INSERT ON public.tickets
FOR EACH ROW
EXECUTE FUNCTION public.check_ticket_owner_approval();


-- ============================================================
-- 9. OPTIONAL: PROMOTE YOUR FIRST ACCOUNT TO ADMIN
-- Run this only after registering your own account.
--
-- Replace the example email with the email used at registration.
-- The WHERE clause only promotes a currently pending account.
-- The RETURNING clause shows whether an account was updated.
-- ============================================================

-- UPDATE public.users
-- SET
--     role = 'admin',
--     account_status = 'approved',
--     reviewed_at = CURRENT_TIMESTAMP,
--     rejection_reason = NULL
-- WHERE LOWER(email) = LOWER('your-email@example.com')
--   AND account_status = 'pending'
-- RETURNING id, full_name, email, role, account_status;


-- ============================================================
-- 9. OPTIONAL: INSERT SAMPLE TICKETS
-- Run this section only after the schema is created and at least
-- one approved user (or admin) exists.
--
-- Ticket ownership is distributed across approved regular users.
-- If no approved regular user exists, approved admins are used.
-- The first approved agent is assigned to most sample tickets.
-- Existing tickets with the same title are not inserted again.
-- ============================================================

BEGIN;

-- Stop with a clear error if there is no eligible ticket owner.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM public.users
        WHERE account_status = 'approved'
          AND role IN ('user', 'admin')
    ) THEN
        RAISE EXCEPTION
            'No approved user or admin exists. Approve an account first.';
    END IF;
END;
$$;

WITH
-- Prefer approved regular users as ticket owners.
regular_owners AS (
    SELECT id
    FROM public.users
    WHERE role = 'user'
      AND account_status = 'approved'
),

-- Use approved admins only when no approved regular user exists.
admin_owners AS (
    SELECT id
    FROM public.users
    WHERE role = 'admin'
      AND account_status = 'approved'
      AND NOT EXISTS (SELECT 1 FROM regular_owners)
),

-- Combine the eligible owners into one list.
owner_pool AS (
    SELECT id FROM regular_owners
    UNION ALL
    SELECT id FROM admin_owners
),

-- Convert owner IDs into an array so sample tickets can be
-- distributed across the available owners.
owners AS (
    SELECT ARRAY_AGG(id ORDER BY id) AS ids
    FROM owner_pool
),

-- Select one approved agent, if one exists.
agent AS (
    SELECT id
    FROM public.users
    WHERE role = 'agent'
      AND account_status = 'approved'
    ORDER BY id
    LIMIT 1
),

-- Define all sample tickets in one place.
sample_tickets (
    ticket_number,
    title,
    description,
    status,
    priority
) AS (
    VALUES
        (
            1,
            'Cannot connect to office VPN',
            'The VPN connection fails after entering credentials. The employee cannot access internal resources.',
            'open',
            'urgent'
        ),
        (
            2,
            'Outlook inbox is not syncing',
            'New emails are not appearing in Outlook even though they are visible through webmail.',
            'in_progress',
            'high'
        ),
        (
            3,
            'Request access to shared folder',
            'Please provide access to the shared finance department folder.',
            'open',
            'medium'
        ),
        (
            4,
            'Laptop overheating',
            'The laptop becomes unusually hot during normal office work and the fan runs constantly.',
            'in_progress',
            'high'
        ),
        (
            5,
            'Password reset request',
            'The employee cannot access their account and requires a password reset.',
            'resolved',
            'low'
        ),
        (
            6,
            'Printer not detected',
            'Windows 11 cannot detect the network printer connected to the office network.',
            'open',
            'medium'
        ),
        (
            7,
            'VPN disconnects after sleep',
            'The VPN disconnects whenever the laptop wakes from sleep mode.',
            'closed',
            'medium'
        ),
        (
            8,
            'New employee account setup',
            'A new employee requires an account and access to the necessary internal applications.',
            'resolved',
            'high'
        ),
        (
            9,
            'Microsoft Teams microphone not working',
            'The microphone works in other applications but is not detected in Microsoft Teams.',
            'open',
            'low'
        ),
        (
            10,
            'Finance shared drive access denied',
            'The user receives an access denied message when opening the finance shared drive.',
            'in_progress',
            'urgent'
        ),
        (
            11,
            'Software installation request',
            'Please install Visual Studio Code on the employee workstation.',
            'resolved',
            'low'
        ),
        (
            12,
            'External monitor flickering',
            'The external monitor flickers intermittently when connected through the docking station.',
            'closed',
            'high'
        )
),

-- Assign owners in rotation. Assign the available agent to tickets
-- except every third ticket, which is deliberately left unassigned.
prepared AS (
    SELECT
        s.title,
        s.description,
        s.status,
        s.priority,

        o.ids[
            ((s.ticket_number - 1) % CARDINALITY(o.ids)) + 1
        ] AS user_id,

        CASE
            WHEN a.id IS NOT NULL
             AND s.ticket_number % 3 <> 0
            THEN a.id
            ELSE NULL
        END AS assigned_to

    FROM sample_tickets AS s
    CROSS JOIN owners AS o
    LEFT JOIN agent AS a ON TRUE
    WHERE CARDINALITY(o.ids) > 0
)

-- Insert only tickets whose titles do not already exist.
INSERT INTO public.tickets (
    title,
    description,
    status,
    priority,
    user_id,
    assigned_to
)
SELECT
    p.title,
    p.description,
    p.status,
    p.priority,
    p.user_id,
    p.assigned_to
FROM prepared AS p
WHERE NOT EXISTS (
    SELECT 1
    FROM public.tickets AS existing
    WHERE existing.title = p.title
)
RETURNING
    id,
    title,
    status,
    priority,
    user_id,
    assigned_to;

COMMIT;


-- ============================================================
-- END OF SUPPORTDESK DATABASE SCRIPT
-- ============================================================
