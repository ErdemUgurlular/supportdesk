"use client";

import { useEffect, useState } from "react";
import { useNotifications } from "@/lib/notifications";

import Toast from "./Toast";

import styles from "./ToastContainer.module.css";

export default function ToastContainer() {
  const { notifications, dismissNotification } = useNotifications();

  // Exit animation for dismissed toasts
  const [exiting, setExiting] = useState(new Set());

  useEffect(() => {
    const currentIds = new Set(notifications.map((n) => n.id));

    // Remove exiting toasts that are no longer in the list
    exiting.forEach((id) => {
      if (!currentIds.has(id)) {
        setExiting((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
      }
    });
  }, [notifications, exiting]);

  const handleDismiss = (id) => {
    setExiting((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });

    // Wait for exit animation before removing from state
    setTimeout(() => {
      dismissNotification(id);
    }, 300);
  };

  if (notifications.length === 0) {
    return null;
  }

  return (
    <div className={styles.container}>
      {notifications.map((notification) => (
        <Toast
          key={notification.id}
          notification={notification}
          onDismiss={handleDismiss}
          className={exiting.has(notification.id) ? styles.exiting : ""}
        />
      ))}
    </div>
  );
}
