"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import styles from "./ReportTicketButton.module.css";

export default function ReportTicketButton({ ticketId, isReported, action }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState(null);

  const router = useRouter();

  function handleReport() {
    setMessage(null);

    startTransition(async () => {
      const result = await action();

      setMessage(result);

      if (result.type === "success" && !isReported) {
        router.refresh();
      }
    });
  }

  return (
    <div className={styles.wrapper}>
      <button
        type="button"
        onClick={handleReport}
        disabled={pending || isReported}
        className={`${styles.reportButton} ${
          isReported ? styles.reported : ""
        }`}
      >
        {pending
          ? "Reporting..."
          : isReported
            ? "Ticket Reported"
            : "Report Ticket"}
      </button>

      {message && (
        <p
          className={
            message.type === "error"
              ? styles.errorMessage
              : styles.successMessage
          }
          role={message.type === "error" ? "alert" : "status"}
        >
          {message.message}
        </p>
      )}
    </div>
  );
}
