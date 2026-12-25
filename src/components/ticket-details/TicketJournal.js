import { formatDate } from "@/lib/formatters";
import NoteForm from "./NoteForm";
import styles from "./TicketJournal.module.css";

function describeEvent(event) {
  const { event_type, previous_value: before, new_value: after } = event;
  switch (event_type) {
    case "created":
      return "Ticket created";
    case "assignment":
      return after
        ? before
          ? "Reassigned from " + before + " to " + after
          : "Assigned to " + after
        : "Assignment removed";
    case "status":
      return (
        "Status changed from " +
        before.replaceAll("_", " ") +
        " to " +
        after.replaceAll("_", " ")
      );
    case "report":
      return after === "true" ? "Ticket reported" : "Report cleared";
  }
}

export default function TicketJournal({ ticketId, activity, notes }) {
  return (
    <>
      {notes && (
        <section className={styles.notes} aria-labelledby="notes-title">
          <h2 id="notes-title">Internal notes</h2>
          <p id="notes-audience">
            Only administrators and the assigned agent can see these notes.
          </p>
          {notes.map((note) => (
            <article key={note.id}>
              <strong>{note.author ?? "Former staff member"}</strong>
              <time dateTime={note.created_at.toISOString()}>
                {formatDate(note.created_at)}
              </time>
              <p>{note.body}</p>
            </article>
          ))}
          <NoteForm ticketId={ticketId} />
        </section>
      )}
      <section className={styles.history} aria-labelledby="history-title">
        <h2 id="history-title">Ticket activity</h2>
        <ol>
          {activity.map((event) => (
            <li key={event.id}>
              <span>{describeEvent(event)}</span>
              <time dateTime={event.occurred_at.toISOString()}>
                {formatDate(event.occurred_at)}
              </time>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
