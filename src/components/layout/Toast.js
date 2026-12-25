"use client";

import { useEffect, useRef } from "react";

import styles from "./Toast.module.css";

const TYPE_CONFIG = {
  success: {
    icon: "✓",
    bg: "#d1fae5",
    text: "#065f46",
    border: "#a7f3d0",
  },
  error: {
    icon: "✕",
    bg: "#fee2e2",
    text: "#991b1b",
    border: "#fecaca",
  },
  warning: {
    icon: "⚠",
    bg: "#fef3c7",
    text: "#92400e",
    border: "#fde68a",
  },
  info: {
    icon: "ℹ",
    bg: "#dbeafe",
    text: "#1e40af",
    border: "#bfdbfe",
  },
};

export default function Toast({ notification, onDismiss }) {
  const config = TYPE_CONFIG[notification.type] || TYPE_CONFIG.info;
  const toastRef = useRef(null);

  // Auto-focus management for accessibility
  useEffect(() => {
    if (toastRef.current) {
      toastRef.current.focus();
    }
  }, []);

  const handleDismiss = () => {
    if (onDismiss) {
      onDismiss(notification.id);
    }
  };

  return (
    <div
      ref={toastRef}
      role="alert"
      aria-live="polite"
      className={`${styles.toast} ${styles[notification.type]} ${styles.visible}`}
      style={{
        backgroundColor: config.bg,
        color: config.text,
        borderColor: config.border,
      }}
    >
      <div className={styles.icon}>{config.icon}</div>
      <div className={styles.content}>
        <div className={styles.message}>{notification.message}</div>
        {notification.title && (
          <div className={styles.title}>{notification.title}</div>
        )}
      </div>
      <button
        type="button"
        className={styles.closeButton}
        onClick={handleDismiss}
        aria-label="Dismiss notification"
      >
        ×
      </button>
    </div>
  );
}
