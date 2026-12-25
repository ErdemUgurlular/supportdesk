import Link from "next/link";

import { formatDate } from "@/lib/formatters";
import { sanitizeText } from "@/lib/security.server";

import styles from "./TicketCard.module.css";

function normalizeClassName(value) {
  return String(value ?? "")
    .toLowerCase()
    .trim()
    .replace(/[_\s-]+/g, "");
}

function formatStatus(status) {
  return String(status ?? "Unknown")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export default function TicketCard({ ticket }) {
  const statusClass = normalizeClassName(ticket.status);
  const priorityClass = normalizeClassName(ticket.priority);

  return (
    <article className={styles.card}>
      <div className={styles.topRow}>
        <span className={styles.ticketId}>Ticket #{ticket.id}</span>

        <span className={`${styles.status} ${styles[statusClass] ?? ""}`}>
          {formatStatus(ticket.status)}
        </span>
      </div>

      <Link href={`/tickets/${ticket.id}`} className={styles.title}>
        {sanitizeText(ticket.title ?? "Untitled Ticket")}
      </Link>

      {ticket.description && (
        <p className={styles.description}>{sanitizeText(ticket.description)}</p>
      )}

      <div className={styles.details}>
        <div className={styles.labels}>
          <span className={`${styles.priority} ${styles[priorityClass] ?? ""}`}>
            <span className={styles.priorityDot} />
            {ticket.priority ?? "Normal"}
          </span>

          {ticket.category && (
            <span className={styles.category}>{ticket.category}</span>
          )}
        </div>

        <span className={styles.date}>{formatDate(ticket.createdAt)}</span>
      </div>

      <div className={styles.footer}>
        <div>
          <span className={styles.footerLabel}>Assigned to</span>

          <span className={styles.footerValue}>
            {sanitizeText(ticket.assignedTo?.name ?? "Unassigned")}
          </span>
        </div>

        <Link href={`/tickets/${ticket.id}`} className={styles.viewLink}>
          View ticket →
        </Link>
      </div>
    </article>
  );
}
