"use client";

import { useState } from "react";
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

  return (
    <div className={styles.wrapper}>
      {!confirming ? (
        <button
          type="button"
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
            Are you sure you want to delete this ticket? All conversation
            messages will also be deleted.
          </p>

          <form action={action} className={styles.actions}>
            <button
              type="button"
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
