"use client";
import { useState, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addInternalNote } from "@/lib/actions/tickets/notes";
import styles from "./TicketJournal.module.css";

export default function NoteForm({ ticketId }: { ticketId: string }) {
  const router = useRouter();
  const input = useRef<HTMLTextAreaElement>(null);
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(
    null,
  );
  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        setResult(null);
        start(async () => {
          try {
            const response = await addInternalNote(ticketId, data);
            setResult(response);
            if (response.ok) {
              if (input.current) input.current.value = "";
              router.refresh();
            }
          } catch {
            setResult({
              ok: false,
              message: "Could not reach SupportDesk. Your draft is still here.",
            });
          }
          input.current?.focus();
        });
      }}
    >
      <label htmlFor="private-note">New internal note</label>
      <textarea
        id="private-note"
        name="note"
        ref={input}
        required
        rows={3}
        maxLength={5000}
        readOnly={pending}
        aria-describedby="notes-audience"
      />
      <button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save internal note"}
      </button>
      {result && <p role={result.ok ? "status" : "alert"}>{result.message}</p>}
    </form>
  );
}
