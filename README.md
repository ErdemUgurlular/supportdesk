# SupportDesk

[![CI](https://github.com/ErdemUgurlular/supportdesk/actions/workflows/ci.yml/badge.svg)](https://github.com/ErdemUgurlular/supportdesk/actions/workflows/ci.yml)

SupportDesk is an internal IT help desk built with Next.js, React and PostgreSQL. Employees submit requests, administrators assign them to agents, and everyone involved can follow the conversation on the ticket.

[Product tour](#product-tour) · [Local setup](#local-setup) · [Testing](#testing) · [Architecture](#architecture) · [Maintenance](#maintenance)

![SupportDesk home page with sign-in and registration options](docs/screenshots/landing-page.png)

## Product tour

### From request to resolution

1. **An employee** signs up and waits for account approval. Once approved, they can create a ticket with a title, description and priority.
2. **An administrator** reviews the queue, filters tickets and assigns an agent.
3. **The agent** updates the status and asks follow-up questions in the conversation. The employee can reply and track progress from their dashboard.
4. **An administrator** can review reported tickets separately and clear a report once it has been addressed.

The screenshots use fictional accounts. Select a dashboard to see it at full size.

| Employee · light theme | Agent · dark theme |
| --- | --- |
| [![Maya's active and resolved tickets](docs/screenshots/user-dashboard.png)](docs/screenshots/user-dashboard.png) | [![Alex's assigned workload by status](docs/screenshots/agent-dashboard.png)](docs/screenshots/agent-dashboard.png) |

### Ticket queue

Administrators can narrow the queue before opening a request to review its priority, status and assignment.

![Administrator ticket filters and support requests](docs/screenshots/all-tickets.png)

<details>
<summary>View the ticket conversation, administrator dashboard and reports</summary>

#### Ticket conversation

Maya reports that her VPN disconnects during calls. Alex asks which network she uses and suggests trying an updated profile.

![VPN ticket with assignment controls and replies from Maya and Alex](docs/screenshots/admin-ticket-details.png)

#### Administrator dashboard

![Ticket totals, recent requests and administration shortcuts](docs/screenshots/admin-dashboard.png)

#### Reported tickets

![Reported requests awaiting administrator review](docs/screenshots/reported-tickets.png)

</details>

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

## Local setup

Use Node.js 24 with npm, PostgreSQL and a SQL client such as pgAdmin. [GitHub Actions](.github/workflows/ci.yml) uses Node.js 24.14.0 and PostgreSQL 15.

### 1. Clone and install

```bash
git clone https://github.com/ErdemUgurlular/supportdesk.git
cd supportdesk
npm ci
```

### 2. Create the development database

Create a database named `supportdesk` owned by your development PostgreSQL role. Connect to it in pgAdmin and execute sections 1–6 of [the setup script](SupportDesk_database_setup.sql). The script creates the tables, indexes and triggers inside the selected database. For an existing database, rerun section 6 to apply the ticket creation rule. Sections 7 and 8 contain commented examples for administrator setup and sample tickets.

### 3. Configure the environment

Copy [.env.local.example](.env.local.example) to `.env.local` in the project root. Fill in your database credentials and generate a separate value for each secret.

```dotenv
DB_HOST=localhost
DB_PORT=5432
DB_NAME=supportdesk
DB_USER=your_database_user
DB_PASSWORD=your_database_password
SESSION_SECRET=your_random_session_secret
RATE_LIMIT_SECRET=your_random_rate_limit_secret
```

Run this command once per secret.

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

Sign in with that account. Register additional accounts and use the admin dashboard to approve them and assign roles. To try the full workflow, approve one employee and one agent, then create a ticket as the employee.

### 6. Production build check

```bash
npm run build
```

`npm start` runs the production build. Use HTTPS for production deployments because the application sets secure cookies in production.

## Testing

Create a separate database named `supportdesk_test`. Copy [.env.test.local.example](.env.test.local.example) to `.env.test.local` and set the test credentials, `DB_TEST_NAME=supportdesk_test` and two independent test secrets. Leave `TRUSTED_CLIENT_IP_HEADER` unset.

Run these commands from the project root. The setup script reads the process environment, so pass the test file explicitly.

```bash
node --env-file=.env.test.local scripts/setup-test-db.mjs
npx playwright install chromium
npm run lint
npm run test:all
```

The setup script verifies the database name and skips administrator promotion and sample tickets. Playwright builds the app and starts a production server on port 3100. Stop any other Next.js process using the same build directory before running browser tests.

### Test commands

| Command | Purpose |
| --- | --- |
| `npm run format` / `npm run format:check` | Format source, tests and scripts or check formatting without writing |
| `npm run lint` | Strict ESLint check (zero warnings allowed) |
| `npm test` | Unit tests |
| `npm run test:watch` | Unit test watch mode |
| `npm run test:coverage` | Unit and component coverage report |
| `npm run test:integration` | PostgreSQL integration tests |
| `npm run test:components` | React component tests |
| `npm run test:components:watch` | Component watch mode |
| `npm run test:e2e` | Playwright browser tests |
| `npm run test:e2e:ui` | Interactive Playwright runner |
| `npm run test:e2e:report` | Open HTML test report |
| `npm run test:all` | Run all four test suites |

### Continuous integration

Pushes to `main` and pull requests targeting it run [CI](.github/workflows/ci.yml). The workflow installs locked dependencies, checks formatting and lint, runs unit and component tests, initializes a temporary PostgreSQL database, runs integration and browser tests, and checks the production build. Look for the Playwright report and failure artifacts on the workflow run.

## Architecture

Next.js App Router pages render the interface with React and CSS Modules. [Server Actions](src/lib/actions) validate changes and check permissions. The [data access layer](src/lib/dal) scopes ticket queries to the signed-in account and uses a shared PostgreSQL connection pool.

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

### Data and authentication

- **Accounts** — `users` stores roles, approval decisions and bcrypt password hashes. New accounts need approval before sign-in.
- **Sessions** — `user_sessions` stores hashed refresh tokens. Access tokens expire after 15 minutes. Sessions have a seven-day rolling expiry and a 30-day maximum lifetime.
- **Tickets** — `tickets` links each request to its creator and optional assignee. The report flag is independent of the resolution status. `ticket_comments` stores the conversation.
- **Rate limits** — `auth_rate_limits` tracks attempts by hashed identifier. Successful submissions also count toward the limit.

## Maintenance

Check the target database in `.env.local` before running cleanup. These commands remove expired rate limits and eligible expired or revoked sessions.

```bash
npm run db:cleanup:sessions
npm run db:cleanup:rate-limits
npm run db:cleanup
```

The last command runs both tasks. The repository does not schedule them automatically.

## Scope

This portfolio project models one organization's support desk. It does not include tenant isolation, password recovery, email verification or live chat. Refresh the ticket to see new replies from another session.

## Author

[Erdem Uğurlular](https://github.com/ErdemUgurlular)
