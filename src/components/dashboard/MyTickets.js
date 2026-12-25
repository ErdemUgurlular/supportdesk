import Link from "next/link";

import { formatDate } from "@/lib/formatters";
import { sanitizeText } from "@/lib/security.server";

import styles from "./TicketSection.module.css";

const pageConfig = {
  active: {
    title: "My Active Tickets",
    description: "Track the progress of your support requests.",
    emptyTitle: "No active tickets",
    emptyMessage: "You don't have any unresolved tickets.",
    viewAllHref: "/tickets",
    viewAllLabel: "View My Tickets",
    showCreateButton: true,
  },

  mine: {
    title: "My Recent Tickets",
    description: "Your latest support requests.",
    emptyTitle: "No tickets yet",
    emptyMessage: "You haven't submitted any support tickets.",
    viewAllHref: "/tickets",
    viewAllLabel: "View All Tickets",
    showCreateButton: true,
  },

  assigned: {
    title: "Assigned Tickets",
    description: "Recently assigned support requests.",
    emptyTitle: "No assigned tickets",
    emptyMessage: "You currently have no tickets assigned to you.",
    viewAllHref: "/assigned-tickets",
    viewAllLabel: "View All Assigned Tickets",
    showCreateButton: false,
  },

  all: {
    title: "Recent Tickets",
    description: "Latest support requests across the system.",
    emptyTitle: "No tickets available",
    emptyMessage: "There are no support tickets in the system yet.",
    viewAllHref: "/tickets",
    viewAllLabel: "Manage Tickets",
    showCreateButton: false,
  },
};

function normalizeStatus(status) {
  return String(status ?? "unknown")
    .toLowerCase()
    .trim()
    .replace(/[_\s]+/g, "-");
}

function formatStatus(status) {
  return String(status ?? "Unknown")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export default function MyTickets({
  mode = "active",
  tickets = [],
  totalCount = tickets.length,
}) {
  const config = pageConfig[mode] ?? pageConfig.active;

  // Tickets are already sorted and filtered by the server.
  const previewTickets = tickets.slice(0, 6);

  return (
    <section className={styles.section}>
      <div className={styles.sectionHeader}>
        <div>
          <h2>{config.title}</h2>
          <p>{config.description}</p>
        </div>

        <div>
          {config.showCreateButton && (
            <Link href="/tickets/new" className={styles.createLink}>
              + Create Ticket
            </Link>
          )}
        </div>
      </div>

      {previewTickets.length === 0 ? (
        <div className={styles.emptyState}>
          <h3>{config.emptyTitle}</h3>
          <p>{config.emptyMessage}</p>

          {config.showCreateButton && (
            <Link href="/tickets/new" className={styles.createLink}>
              Create Ticket
            </Link>
          )}
        </div>
      ) : (
        <>
          <div className={styles.ticketList}>
            {previewTickets.map((ticket) => {
              const status = normalizeStatus(ticket.status);

              const statusClass = {
                open: "statusOpen",
                "in-progress": "statusInProgress",
                resolved: "statusResolved",
                closed: "statusClosed",
              }[status];

              return (
                <article key={ticket.id} className={styles.ticketCard}>
                  <div className={styles.ticketContent}>
                    <div className={styles.ticketHeading}>
                      <h3>{sanitizeText(ticket.title ?? "Untitled Ticket")}</h3>

                      <span
                        className={`${styles.status} ${
                          styles[statusClass] ?? styles.statusDefault
                        }`}
                      >
                        {formatStatus(ticket.status)}
                      </span>
                    </div>

                    <div className={styles.ticketMeta}>
                      <span>ID: {ticket.id}</span>

                      <span>Priority: {ticket.priority ?? "Normal"}</span>

                      <span>Created: {formatDate(ticket.createdAt)}</span>

                      {mode === "all" && ticket.assignedTo?.name && (
                        <span>
                          Assigned to:
                          {sanitizeText(ticket.assignedTo.name)}
                        </span>
                      )}
                    </div>
                  </div>

                  <Link
                    href={`/tickets/${ticket.id}`}
                    className={styles.detailsLink}
                  >
                    View Details →
                  </Link>
                </article>
              );
            })}
          </div>

          <div className={styles.sectionFooter}>
            <span>
              Showing {previewTickets.length} of {totalCount} tickets
            </span>

            <Link href={config.viewAllHref} className={styles.detailsLink}>
              {config.viewAllLabel} →
            </Link>
          </div>
        </>
      )}
    </section>
  );
}
