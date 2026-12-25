"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { useNotifications } from "@/lib/notifications";

import styles from "./TicketStatusSelector.module.css";

const STATUS_OPTIONS = [
  { value: "open", label: "Open" },
  { value: "in_progress", label: "In Progress" },
  { value: "resolved", label: "Resolved" },
  { value: "closed", label: "Closed" },
];

export default function TicketStatusSelector({ currentStatus, action }) {
  const [selectedStatus, setSelectedStatus] = useState(currentStatus);

  const [previousServerStatus, setPreviousServerStatus] =
    useState(currentStatus);

  const [message, setMessage] = useState(null);

  const [isPending, startTransition] = useTransition();

  const router = useRouter();
  const { showNotification } = useNotifications();

  // Synchronize when refreshed server data changes.
  if (previousServerStatus !== currentStatus) {
    setPreviousServerStatus(currentStatus);
    setSelectedStatus(currentStatus);
  }

  function handleStatusChange(event) {
    const nextStatus = event.target.value;
    const previousStatus = selectedStatus;

    if (nextStatus === previousStatus) {
      return;
    }

    setSelectedStatus(nextStatus);
    setMessage(null);

    startTransition(async () => {
      try {
        const result = await action(nextStatus);

        setMessage(result);

        if (result.type === "success") {
          showNotification({
            type: "success",
            message: result.message ?? "Ticket status updated.",
          });
          router.refresh();
        } else {
          showNotification({
            type: "error",
            message: result.message ?? "Unable to update ticket status.",
          });
          setSelectedStatus(previousStatus);
        }
      } catch (error) {
        console.error("Ticket status update error:", error);

        showNotification({
          type: "error",
          message: "Unable to update ticket status.",
        });

        setSelectedStatus(previousStatus);

        setMessage({
          type: "error",
          message: "Unable to update ticket status.",
        });
      }
    });
  }

  return (
    <div className={styles.container}>
      <label htmlFor="ticket-status" className={styles.label}>
        Change Ticket Status
      </label>

      <select
        id="ticket-status"
        className={styles.select}
        value={selectedStatus}
        onChange={handleStatusChange}
        disabled={isPending}
      >
        {STATUS_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>

      {isPending && <p className={styles.pending}>Updating status...</p>}

      {message && !isPending && (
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
