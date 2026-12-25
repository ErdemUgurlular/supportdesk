import TicketJournal from "./TicketJournal";
import { canAccessAdminArea, canUpdateTicketStatus } from "@/lib/authorization";
import Link from "next/link";

import { formatDate } from "@/lib/formatters";

import TicketChat from "./TicketChat";
import DeleteTicketButton from "./DeleteTicketButton";
import AgentAssignment from "./AgentAssignment";
import ReportTicketButton from "./ReportTicketButton";
import TicketStatusSelector from "./TicketStatusSelector";
import {
  Skeleton,
  SkeletonCard,
  SkeletonTicket,
} from "@/components/layout/Skeleton";
import { sanitizeText } from "@/lib/security.server";

import styles from "./TicketDetails.module.css";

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

export default function TicketDetails({
  ticket,
  comments,
  activity = [],
  notes,
  currentUser,
  agents,
  sendMessageAction,
  deleteTicketAction,
  assignTicketAction,
  reportTicketAction,
  updateTicketStatusAction,
  loading = false,
}) {
  if (loading || !ticket) {
    return (
      <main className={styles.page}>
        <div className={styles.container}>
          <Link href="/tickets" className={styles.backLink}>
            ← Back to Tickets
          </Link>

          <header className={styles.pageHeader}>
            <div>
              <span className={styles.ticketNumber}>Ticket #—</span>
              <h1>Loading ticket...</h1>
              <p>Please wait while we load the ticket details.</p>
            </div>
          </header>

          <SkeletonCard />

          {canAccessAdminArea(currentUser) && (
            <div className={styles.assignmentSkeleton}>
              <Skeleton variant="header" />
              <Skeleton variant="text" className={styles.skeletonShort} />
            </div>
          )}

          <section className={styles.chatSection}>
            <div className={styles.chatHeader}>
              <div>
                <h2>Conversation</h2>
                <p>Messages between the ticket owner and support team.</p>
              </div>
            </div>
            <div className={styles.skeletonChat}>
              {[...Array(3)].map((_, i) => (
                <SkeletonTicket key={i} />
              ))}
            </div>
          </section>
        </div>
      </main>
    );
  }

  const statusClass = styles[`status_${ticket.status}`] ?? styles.status_open;

  const priorityClass =
    styles[`priority_${ticket.priority}`] ?? styles.priority_medium;

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <Link href="/tickets" className={styles.backLink}>
          ← Back to Tickets
        </Link>

        <header className={styles.pageHeader}>
          <div>
            <span className={styles.ticketNumber}>Ticket #{ticket.id}</span>

            <h1>{sanitizeText(ticket.title)}</h1>

            <p>
              Review your support request and communicate with the support team
              below.
            </p>
          </div>
          <div className={styles.headerActions}>
            <ReportTicketButton
              ticketId={ticket.id}
              isReported={ticket.report_status}
              action={reportTicketAction}
            />

            {canAccessAdminArea(currentUser) && (
              <DeleteTicketButton action={deleteTicketAction} />
            )}
          </div>
        </header>

        <section className={styles.detailsCard}>
          <div className={styles.cardHeader}>
            <h2>Ticket Details</h2>

            <div className={styles.badges}>
              <span className={`${styles.badge} ${statusClass}`}>
                {STATUS_LABELS[ticket.status] ?? ticket.status}
              </span>

              <span className={`${styles.badge} ${priorityClass}`}>
                {PRIORITY_LABELS[ticket.priority] ?? ticket.priority}
              </span>
            </div>
          </div>

          <div className={styles.descriptionSection}>
            <h3>Description</h3>

            <p className={styles.description}>
              {sanitizeText(ticket.description)}
            </p>
          </div>

          <div className={styles.metadata}>
            <div>
              <span>Created By</span>
              <strong>{sanitizeText(ticket.creator_name)}</strong>
            </div>

            <div>
              <span>Assigned Agent</span>
              <strong>
                {sanitizeText(ticket.assignee_name ?? "Not assigned")}
              </strong>
            </div>

            <div>
              <span>Created At</span>
              <strong>{formatDate(ticket.created_at)}</strong>
            </div>

            <div>
              <span>Last Updated</span>
              <strong>{formatDate(ticket.updated_at)}</strong>
            </div>
          </div>
          {canUpdateTicketStatus(currentUser) && (
            <div className={styles.statusControls}>
              <TicketStatusSelector
                currentStatus={ticket.status}
                action={updateTicketStatusAction}
              />
            </div>
          )}
        </section>

        {/* Admin-only agent assignment */}
        {canAccessAdminArea(currentUser) && (
          <AgentAssignment
            agents={agents}
            currentAssignedId={ticket.assigned_to}
            action={assignTicketAction}
          />
        )}

        <section className={styles.chatSection}>
          <div className={styles.chatHeader}>
            <div>
              <h2>Conversation</h2>
              <p>Messages between the ticket owner and support team.</p>
            </div>

            <span className={styles.commentCount}>
              {comments.length} messages
            </span>
          </div>

          <TicketChat
            comments={comments}
            currentUserId={currentUser.id}
            action={sendMessageAction}
          />
        </section>
        <TicketJournal ticketId={ticket.id} activity={activity} notes={notes} />
      </div>
    </main>
  );
}
