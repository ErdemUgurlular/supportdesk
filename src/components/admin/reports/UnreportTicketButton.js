"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import styles from "./UnreportTicketButton.module.css";

export default function UnreportTicketButton({ action }) {
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState(null);

  const router = useRouter();

  function handleUnreport() {
    setMessage(null);

    startTransition(async () => {
      try {
        const result = await action();

        setMessage(result);

        if (result.type === "success") {
          router.refresh();
        }
      } catch (error) {
        console.error("Unreport button error:", error);

        setMessage({
          type: "error",
          message: "Unable to update the report status.",
        });
      }
    });
  }

  return (
    <div className={styles.container}>
      <button
        type="button"
        className={styles.button}
        onClick={handleUnreport}
        disabled={isPending}
      >
        {isPending ? "Updating..." : "Remove Report"}
      </button>

      {message && (
        <p
          className={message.type === "success" ? styles.success : styles.error}
          role="status"
        >
          {message.message}
        </p>
      )}
    </div>
  );
}
