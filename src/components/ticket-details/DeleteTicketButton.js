"use client";

import { useState, useRef, useEffect } from "react";
import { useFormStatus } from "react-dom";

import styles from "./DeleteTicketButton.module.css";

function ConfirmButton() {
  const { pending } = useFormStatus();

  return (
    <button type="submit" disabled={pending} className={styles.confirmButton}>
      {pending ? "Deleting..." : "Yes, Delete Ticket"}
    </button>
  );
}

export default function DeleteTicketButton({ action }) {
  const [confirming, setConfirming] = useState(false);

  const trigger = useRef(null);
  const cancel = useRef(null);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (confirming) cancel.current?.focus();
    else if (wasOpen.current) trigger.current?.focus();
    wasOpen.current = confirming;
  }, [confirming]);
  return (
    <div
      className={styles.wrapper}
      onKeyDown={(e) => {
        if (e.key === "Escape") setConfirming(false);
      }}
    >
      {!confirming ? (
        <button
          type="button"
          ref={trigger}
          className={styles.deleteButton}
          onClick={() => setConfirming(true)}
        >
          Delete Ticket
        </button>
      ) : (
        <div
          className={styles.confirmation}
          role="alertdialog"
          aria-label="Confirm ticket deletion"
        >
          <p className={styles.confirmationP}>
            Are you sure you want to delete this ticket? All messages, internal
            notes and activity will also be deleted.
          </p>

          <form action={action} className={styles.actions}>
            <button
              type="button"
              ref={cancel}
              className={styles.cancelButton}
              onClick={() => setConfirming(false)}
            >
              Cancel
            </button>

            <ConfirmButton />
          </form>
        </div>
      )}
    </div>
  );
}
