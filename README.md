# SupportDesk

A full-stack IT support ticket management application built with Next.js, React and PostgreSQL. SupportDesk models an internal help desk where employees submit technical issues, support agents resolve assigned tickets, and administrators manage accounts and ticket workflows.

[![CI](https://github.com/ErdemUgurlular/supportdesk/actions/workflows/ci.yml/badge.svg)](https://github.com/ErdemUgurlular/supportdesk/actions/workflows/ci.yml) ![Next.js](https://img.shields.io/badge/Next.js-16.4.6-black) ![React](https://img.shields.io/badge/React-19.3.0-61DAFB) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169E1) ![Node.js](https://img.shields.io/badge/Node.js-24.14.0-339933)

> Portfolio project designed for local evaluation. It models a single help desk with SaaS-style workflows; it is not a hosted or multi-tenant SaaS service.

## Contents

- [Application screenshots](#application-screenshots)
- [Features](#features)
- [Technology stack](#technology-stack)
- [Architecture](#architecture)
- [Database design](#database-design)
- [Authentication and security](#authentication-and-security)
- [Getting started](#getting-started)
- [Testing](#testing)
- [Continuous integration](#continuous-integration)
- [Database maintenance](#database-maintenance)
- [Project structure](#project-structure)
- [Scope and limitations](#scope-and-limitations)

## Application screenshots

Actual application screens captured in the local development environment.

### Landing page

Public entry point for registration and sign-in.

![Landing page](docs/screenshots/landing-page.png)

### User dashboard

Personal ticket statistics, active requests and resolved tickets.

![User dashboard](docs/screenshots/user-dashboard.png)

<details>
<summary>More application screens</summary>

### Administrator dashboard

System-wide ticket statistics and recent support requests.

![Administrator dashboard](docs/screenshots/admin-dashboard.png)

### Ticket management

Search, filter and sort support tickets by status and priority.

![Ticket management](docs/screenshots/all-tickets.png)

### Ticket details and conversation

Administrator controls for assignment, status updates and ticket conversations.

![Ticket details and conversation](docs/screenshots/admin-ticket-details.png)

### Reported tickets

Administrator review and removal of ticket reports.

![Reported tickets](docs/screenshots/reported-tickets.png)

</details>

## Features

- Registration with administrator approval and role-based dashboards.
- Ticket creation, assignment, status updates, priorities and threaded ticket comments.
- Ticket search, filtering, sorting and pagination.
- Ticket reporting and administrator review of reported tickets.
- Account approval, rejection, role changes and deletion, with safeguards for administrator accounts.
- Database-backed sessions, refresh-token rotation and authentication rate limiting.
- Cached server-side data access with mutation-driven invalidation.

### Roles and permissions

| Capability | User | Agent | Administrator |
| --- | --- | --- | --- |
| View dashboard | Personal | Assigned workload | System-wide |
| View tickets | Own | Assigned | All |
| Create tickets | Yes | — | — |
| Comment and report | Own | Assigned | Accessible tickets |
| Update ticket status | — | Assigned | All |
| Assign or delete tickets | — | — | Yes |
| Manage accounts and reported tickets | — | — | Yes |

New accounts begin as `pending`. Only approved accounts can authenticate. Ticket statuses are `open`, `in_progress`, `resolved` and `closed`; priorities are `low`, `medium`, `high` and `urgent`.

## Technology stack

| Layer | Technology |
| --- | --- |
| Application | Next.js 16.4.6 (App Router, Server Components, Server Actions) |
| UI | React 19.3.0, JavaScript, CSS Modules |
| Runtime | Node.js 24.14.0 |
| Database | PostgreSQL (17 in CI), `pg` connection pool, parameterized SQL |
| Authentication | `jose`, `bcryptjs`, Node.js crypto |
| Testing | Vitest, React Testing Library, jsdom, Playwright Chromium |
| Quality and automation | ESLint, GitHub Actions |

## Architecture

```mermaid
flowchart TD
    B[Browser / React UI] --> N[Next.js App Router]
    N --> G[Authentication and role gates]
    G --> D[Server-side data access layer]
    N --> A[Server Actions / Route Handlers]
    A --> V[Validation and authorization]
    V --> P[(PostgreSQL)]
    D --> C[Cache Components]
    C --> P
    V --> I[Cache tag invalidation]
    I --> C
```

The application separates presentation, request-time authentication, data access and mutations. Server Actions enforce permissions independently of UI visibility. Ticket queries are scoped by authenticated identity and role.

Next.js Cache Components are enabled. Data access functions use `use cache`, `cacheLife` and `cacheTag`; successful mutations invalidate relevant tags using `updateTag`. Authentication is performed outside persistent caches. Comments become visible to other sessions on a fresh request rather than through a live messaging connection.

### Main routes

| Route | Purpose |
| --- | --- |
| `/`, `/login`, `/sign-up` | Public landing and authentication |
| `/dashboard` | Role-specific dashboard |
| `/tickets`, `/tickets/new` | User tickets and creation |
| `/assigned-tickets` | Agent workload |
| `/tickets/[ticketId]` | Authorized ticket details and comments |
| `/admin/users` | Account management |
| `/admin/tickets` | All tickets |
| `/admin/reports` | Reported tickets |
| `/api/auth/me`, `/api/auth/refresh` | Session information and refresh |
| `/api/tickets` | Authenticated ticket retrieval |

## Database design

```mermaid
erDiagram
    USERS ||--o{ USER_SESSIONS : owns
    USERS ||--o{ TICKETS : creates
    USERS o|--o{ TICKETS : assigned_to
    USERS ||--o{ TICKET_COMMENTS : writes
    TICKETS ||--o{ TICKET_COMMENTS : contains
    AUTH_RATE_LIMITS {
        varchar key_hash PK
        integer attempts
        timestamptz expires_at
    }
    USERS {
        bigint id PK
        varchar email UK
        varchar role
        varchar account_status
    }
    USER_SESSIONS {
        uuid id PK
        bigint user_id FK
        varchar refresh_token_hash UK
        timestamptz expires_at
        timestamptz absolute_expires_at
        timestamptz revoked_at
    }
    TICKETS {
        bigint id PK
        bigint user_id FK
        bigint assigned_to FK
        varchar status
        varchar priority
        boolean report_status
    }
    TICKET_COMMENTS {
        bigint id PK
        bigint ticket_id FK
        bigint user_id FK
        text message
    }
```

The schema includes foreign keys, unique email and refresh-token constraints, status and role checks, query indexes, automatic `updated_at` triggers and a trigger preventing unapproved users from creating tickets. Rate limit counters are independent of user records, allowing throttling before an account exists.

## Authentication and security

- Passwords are hashed using bcrypt with 12 salt rounds.
- Access tokens are signed JWTs (HS256) with a 15-minute lifetime.
- Random refresh tokens are stored as hashes in PostgreSQL; sessions have a seven-day rolling expiry and a 30-day absolute expiry.
- Authentication cookies are HTTP-only, SameSite=Lax and Secure in production mode.
- Session validation checks revocation, expiration and current account approval. Role and account changes revoke affected sessions.
- Administrative mutations use transactions and advisory locking to protect account-management invariants.
- Authentication rate limiting uses atomic PostgreSQL upserts and HMAC-SHA256 identifiers, with separate fixed windows for each operation.

| Operation | Email-based limit |
| --- | --- |
| Sign in | 5 submissions per 15 minutes |
| Sign up | 3 submissions per 60 minutes |

Validly formatted submissions count even if authentication succeeds. Expired counters reset on the next attempt. The optional trusted-IP limiter is disabled for the intended local setup; do not configure a client IP header unless a trusted proxy overwrites it.

## Getting started

### Prerequisites

- Node.js 24.14.0 and npm
- PostgreSQL (17 recommended to match CI)
- pgAdmin or another PostgreSQL client
- Git

### 1. Clone and install

```bash
git clone https://github.com/ErdemUgurlular/supportdesk.git
cd supportdesk
npm ci
```

### 2. Initialize the development database

Create a PostgreSQL database named `supportdesk` and a database user with the necessary schema and application permissions. Connect to that database in pgAdmin and open `SupportDesk_database_setup.sql`.

**Execute only the schema portion before the marker `-- 9. OPTIONAL: PROMOTE YOUR FIRST ACCOUNT TO ADMIN`.** Do not execute the optional sample-ticket section on a fresh database: it requires an approved account.

### 3. Configure the environment

Copy the supplied template (Git Bash/macOS/Linux):

```bash
cp env.local.example .env.local
```

Set the actual values in `.env.local`:

```dotenv
DB_HOST=localhost
DB_PORT=5432
DB_NAME=supportdesk
DB_USER=your_database_user
DB_PASSWORD=your_database_password
SESSION_SECRET=your_random_session_secret
RATE_LIMIT_SECRET=your_random_rate_limit_secret
```

Generate two independent secrets by running the following command twice:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Never commit real credentials or secrets. Leave `TRUSTED_CLIENT_IP_HEADER` unset for local use.

### 4. Start the application

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 5. Bootstrap the first administrator

Register an account using the sign-up form. In pgAdmin, run the following against the development database, replacing the example email with your registered address:

```sql
UPDATE public.users
SET role = 'admin',
    account_status = 'approved',
    reviewed_at = CURRENT_TIMESTAMP,
    rejection_reason = NULL
WHERE LOWER(email) = LOWER('your-email@example.com')
  AND account_status = 'pending'
RETURNING id, full_name, email, role, account_status;
```

Sign in with that account. Register additional accounts and use the admin dashboard to approve them and assign roles. Optionally execute the sample-ticket section of the SQL setup file after eligible accounts exist.

### 6. Production build check

```bash
npm run build
```

`npm start` runs the production build. Production-mode secure cookies require an appropriate HTTPS environment for reliable authentication; the development server is the intended local demonstration workflow.

## Testing

The repository contains 99 defined automated test cases across four layers (including parameterized cases).

| Suite | Cases | Coverage focus |
| --- | ---: | --- |
| Unit | 42 | Authorization, sessions, authentication actions, ticket filters |
| Integration | 35 | Real PostgreSQL workflows, constraints, rate limits, concurrent requests |
| Component | 13 | Forms, ticket controls, chat, filters, administrator actions |
| End-to-end | 9 | Browser authentication, rate limiting, cross-role ticket lifecycle |
| **Total** | **99** | |

### Set up the isolated test database

Create a separate database named `supportdesk_test`. Never use the development database for integration or browser tests.

```bash
cp env.test.example .env.test.local
```

Configure `.env.test.local` as follows (use your own test credentials and test-only secrets):

```dotenv
DB_HOST=localhost
DB_PORT=5432
DB_TEST_NAME=supportdesk_test
DB_USER=your_database_user
DB_PASSWORD=your_database_password
SESSION_SECRET=your_test_only_session_secret_at_least_32_characters
RATE_LIMIT_SECRET=your_test_only_rate_limit_secret_at_least_32_characters
TRUSTED_CLIENT_IP_HEADER=
```

Use `DB_TEST_NAME`, not just `DB_NAME`, because the test scripts explicitly validate this variable.

```bash
npm run db:test:setup
npx playwright install chromium
```

The setup script checks the database name and initializes only the schema, excluding optional administrator promotion and sample data. Playwright launches its own Next.js development server on port 3100 and points it at the test database.

### Test commands

| Command | Purpose |
| --- | --- |
| `npm run lint` | Strict ESLint check (zero warnings allowed) |
| `npm test` | Unit tests |
| `npm run test:watch` | Unit test watch mode |
| `npm run test:coverage` | Unit test coverage report |
| `npm run test:integration` | PostgreSQL integration tests |
| `npm run test:components` | React component tests |
| `npm run test:components:watch` | Component watch mode |
| `npm run test:e2e` | Playwright browser tests |
| `npm run test:e2e:ui` | Interactive Playwright runner |
| `npm run test:e2e:report` | Open HTML test report |
| `npm run test:all` | Run all four test suites |

Recommended verification before committing:

```bash
npm run lint
npm run test:all
npm run build
```

## Continuous integration

The `SupportDesk CI` GitHub Actions workflow runs on pushes, pull requests and manual dispatch. It provisions a temporary PostgreSQL 17 service, installs locked dependencies, checks lint, initializes the test schema, runs all four test suites and verifies the Next.js build. Playwright reports and failure artifacts are uploaded for debugging. The badge above links to actual workflow status.

## Database maintenance

Run these commands from the project root with the intended development database configured:

```bash
npm run db:cleanup:sessions
node scripts/cleanup-rate-limit.mjs
```

The session script deletes expired sessions, absolutely expired sessions, or sessions revoked at least 30 days ago. The rate limit script deletes expired counters. Active records are preserved by the deletion predicates.

These are standalone maintenance scripts; the repository does not include an automatic scheduler. For local Windows use, they can be scheduled hourly using Task Scheduler, with the project root as the working directory. PostgreSQL must be running. Expiration is enforced by the application even when maintenance has not run.

## Project structure

```text
supportdesk/
├── .github/workflows/ci.yml
├── scripts/                 # Database setup, cleanup, E2E server
├── src/
│   ├── app/                 # App Router pages, layouts, API routes
│   │   ├── (public)/
│   │   ├── (protected)/
│   │   └── api/
│   ├── components/          # Forms, dashboards, tickets, admin UI
│   └── lib/
│       ├── actions/         # Server-side mutations
│       ├── dal/             # Cached and authorized data access
│       ├── auth.js
│       ├── authorization.js
│       ├── db.js
│       └── rate-limit.js
├── tests/
│   ├── unit/
│   ├── integration/
│   ├── components/
│   └── e2e/
├── SupportDesk_database_setup.sql
├── env.local.example
├── env.test.example
└── package.json
```

## Scope and limitations

SupportDesk is a local portfolio application, not a production security-certified service. It does not implement tenant isolation, billing, email verification, password recovery or real-time messaging. Email-only throttling does not prevent distributed attempts against many different accounts and can temporarily lock out a targeted email. Public deployment would require additional operational and security controls.

## Author

[Erdem Uğurlular](https://github.com/ErdemUgurlular)

Built as a full-stack portfolio project to demonstrate application architecture, relational data modeling, secure authentication patterns and automated software testing.
