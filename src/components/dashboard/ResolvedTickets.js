import Link from "next/link";

import styles from "./TicketSection.module.css";

function formatDate(date) {
  if (!date) return "Date unavailable";

  return new Date(date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function ResolvedTickets({
  tickets = [],
  totalCount = tickets.length,
}) {
  const previewTickets = tickets.slice(0, 6);

  return (
    <section className={styles.section}>
      <div className={styles.sectionHeader}>
        <div>
          <h2>Resolved Tickets</h2>
          <p>Your successfully resolved support requests.</p>
        </div>

        <span className={styles.resolvedCount}>{totalCount} Resolved</span>
      </div>

      {previewTickets.length === 0 ? (
        <div className={styles.emptyState}>
          <h3>No resolved tickets yet</h3>
          <p>Your resolved support requests will appear here.</p>
        </div>
      ) : (
        <>
          <div className={styles.ticketList}>
            {previewTickets.map((ticket) => (
              <article key={ticket.id} className={styles.ticketCard}>
                <div className={styles.ticketContent}>
                  <div className={styles.ticketHeading}>
                    <h3>{ticket.title ?? "Untitled Ticket"}</h3>

                    <span
                      className={`${styles.status} ${styles.statusResolved}`}
                    >
                      Resolved
                    </span>
                  </div>

                  {ticket.description && (
                    <p className={styles.description}>{ticket.description}</p>
                  )}

                  <div className={styles.ticketMeta}>
                    <span>ID: {ticket.id}</span>

                    <span>Priority: {ticket.priority ?? "Normal"}</span>

                    <span>Last updated: {formatDate(ticket.updatedAt)}</span>
                  </div>
                </div>

                <Link
                  href={`/tickets/${ticket.id}`}
                  className={styles.detailsLink}
                >
                  View Details →
                </Link>
              </article>
            ))}
          </div>

          <div className={styles.sectionFooter}>
            <span>
              Showing {previewTickets.length} of {totalCount} resolved tickets
            </span>

            <Link
              href="/tickets?status=resolved"
              className={styles.detailsLink}
            >
              View Resolved Tickets →
            </Link>
          </div>
        </>
      )}
    </section>
  );
}
