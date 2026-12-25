import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { withDatabase, migrate } from "./database.mjs";

const accounts = [
  ["Maya Chen", "employee", "user"],
  ["Alex Rivera", "agent", "agent"],
  ["Jordan Lee", "admin", "admin"],
  ["Sam Carter", "pending", "user"],
];
const tickets = [
  [
    "VPN disconnects during calls",
    "The VPN drops during video calls on my home network.",
    "in_progress",
    "high",
  ],
  [
    "Access to design files",
    "Please grant read access to the shared design folder.",
    "open",
    "medium",
  ],
  [
    "Printer offline",
    "The second floor printer stopped responding this morning.",
    "resolved",
    "low",
  ],
  [
    "Calendar invitations arrive twice",
    "Meeting invitations appear twice on my phone.",
    "closed",
    "medium",
  ],
  [
    "Conference room display flickers",
    "The display flickers when connected over HDMI.",
    "open",
    "urgent",
  ],
];

const password = await withDatabase("seed", async (client) => {
  await migrate(client);
  const emails = accounts.map(([, login]) => login + "@supportdesk.example");
  const { rows } = await client.query(
    "SELECT lower(email) AS email FROM public.users WHERE lower(email)=ANY($1::text[])",
    [emails],
  );
  if (rows.length === accounts.length) return null;
  if (rows.length)
    throw new Error(
      "Some demo addresses are already taken. No accounts were modified.",
    );
  const secret = randomBytes(18).toString("base64url");
  const ids = {};
  for (const [i, [name, login, role]] of accounts.entries()) {
    const result = await client.query(
      `INSERT INTO public.users(full_name,email,role,account_status,password_hash)
 VALUES($1,$2,$3,$4,$5) RETURNING id`,
      [
        name,
        emails[i],
        role,
        login === "pending" ? "pending" : "approved",
        await bcrypt.hash(secret, 12),
      ],
    );
    ids[login] = result.rows[0].id;
  }
  for (const [i, [title, description, status, priority]] of tickets.entries()) {
    const { rows } = await client.query(
      `INSERT INTO public.tickets
 (title,description,status,priority,user_id,assigned_to,report_status,created_at)
 VALUES($1,$2,$3,$4,$5,$6,$7,now()-$8::int*interval '1 hour') RETURNING id`,
      [
        title,
        description,
        status,
        priority,
        ids.employee,
        i === 1 ? null : ids.agent,
        i === 4,
        i + 1,
      ],
    );
    if (i === 0)
      await client.query(
        `INSERT INTO public.ticket_comments(ticket_id,user_id,message,created_at)
 VALUES ($1,$2,'Does it also happen on the office network?',now()-interval '25 minutes'),
 ($1,$3,'Only at home. The video call stays connected.',now()-interval '20 minutes')`,
        [rows[0].id, ids.agent, ids.employee],
      );
  }
  return secret;
});
if (password)
  console.log(
    "Demo accounts created. Save this one-time display of their shared local password:",
    password,
  );
else
  console.log(
    "Demo addresses already exist. Existing accounts and tickets were left unchanged.",
  );
