import UnreportTicketButton from "./UnreportTicketButton";
import { unreportTicketAction } from "@/lib/actions/ticket-details-actions";
import { formatDate } from "@/lib/formatters";
import { sanitizeText } from "@/lib/security.server";

import Link from "next/link";

import styles from "./ReportedTickets.module.css";

const STATUS_LABELS = {
  open: "Open",
  in_progress: "In Progress",
  resolved: "Resolved",
  closed: "Closed",
};

const PRIORITY_LABELS = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};

export default function ReportedTickets({ tickets }) {
  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <header className={styles.header}>
          <div>
            <span className={styles.eyebrow}>ADMINISTRATION</span>

            <h1>Reported Tickets</h1>

            <p>Review tickets reported by users, agents, and administrators.</p>
          </div>

          <div className={styles.countCard}>
            <span>Total Reports</span>
            <strong>{tickets.length}</strong>
          </div>
        </header>

        {tickets.length === 0 ? (
          <section className={styles.emptyState}>
            <div className={styles.emptyIcon}>!</div>

            <h2>No reported tickets</h2>

            <p>There are currently no tickets requiring report review.</p>

            <Link href="/dashboard">Back to Dashboard</Link>
          </section>
        ) : (
          <section className={styles.ticketList}>
            {tickets.map((ticket) => {
              const unreportAction = unreportTicketAction.bind(null, ticket.id);
              return (
                <article key={ticket.id} className={styles.ticketCard}>
                  <div className={styles.ticketHeader}>
                    <div>
                      <span className={styles.ticketId}>
                        TICKET #{ticket.id}
                      </span>

                      <h2>{sanitizeText(ticket.title)}</h2>
                    </div>

                    <span className={styles.reportBadge}>Reported</span>
                  </div>

                  <p className={styles.description}>
                    {sanitizeText(ticket.description)}
                  </p>

                  <div className={styles.metadata}>
                    <div>
                      <span>Created By</span>
                      <strong>{sanitizeText(ticket.creator_name)}</strong>
                    </div>

                    <div>
                      <span>Assigned Agent</span>
                      <strong>
                        {sanitizeText(ticket.assignee_name ?? "Unassigned")}
                      </strong>
                    </div>

                    <div>
                      <span>Status</span>
                      <strong>
                        {STATUS_LABELS[ticket.status] ?? ticket.status}
                      </strong>
                    </div>

                    <div>
                      <span>Priority</span>
                      <strong>
                        {PRIORITY_LABELS[ticket.priority] ?? ticket.priority}
                      </strong>
                    </div>

                    <div>
                      <span>Last Updated</span>
                      <strong>{formatDate(ticket.updated_at)}</strong>
                    </div>
                  </div>

                  <div className={styles.cardActions}>
                    <Link href={`/tickets/${ticket.id}`}>Review Ticket</Link>

                    <UnreportTicketButton action={unreportAction} />
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </div>
    </main>
  );
}
