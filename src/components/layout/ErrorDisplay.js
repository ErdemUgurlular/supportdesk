"use client";

import styles from "./ErrorDisplay.module.css";

/**
 * @typedef {Object} ErrorConfig
 * @property {string} icon
 * @property {string} color
 * @property {string} bg
 * @property {string} border
 */

/**
 * @typedef {Record<"error"|"warning"|"info"|"success", ErrorConfig>} ErrorConfigMap
 */

/**
 * @type {ErrorConfigMap}
 */
const TYPE_CONFIG = {
  error: {
    icon: "✕",
    color: "#991b1b",
    bg: "#fee2e2",
    border: "#fecaca",
  },
  warning: {
    icon: "⚠",
    color: "#92400e",
    bg: "#fef3c7",
    border: "#fde68a",
  },
  info: {
    icon: "ℹ",
    color: "#1e40af",
    bg: "#dbeafe",
    border: "#bfdbfe",
  },
  success: {
    icon: "✓",
    color: "#065f46",
    bg: "#d1fae5",
    border: "#a7f3d0",
  },
};

/**
 * @typedef {Object} ErrorDisplayProps
 * @property {string} message - Error message to display
 * @property {"error"|"warning"|"info"|"success"} [type] - Type of error (default: "error")
 * @property {string} [title] - Optional title
 * @property {Function} [onDismiss] - Dismiss callback
 * @property {boolean} [dismissible] - Whether dismissible (default: false)
 * @property {React.ReactNode} [icon] - Custom icon
 */

/**
 * Error display component with theme-aware styling
 * @param {ErrorDisplayProps} props - Component props
 * @returns {JSX.Element} Error display element
 */
export default function ErrorDisplay({
  message,
  type = "error",
  title,
  onDismiss,
  dismissible = false,
  icon,
}) {
  const config = TYPE_CONFIG[type];

  return (
    <div
      className={styles.errorDisplay}
      style={{
        backgroundColor: config.bg,
        color: config.color,
        borderColor: config.border,
      }}
      role={type === "error" ? "alert" : "status"}
      aria-live="polite"
    >
      <div className={styles.errorContent}>
        <div className={styles.errorIcon}>
          {icon ?? config.icon}
        </div>
        <div className={styles.errorText}>
          {title && <h3 className={styles.errorTitle}>{title}</h3>}
          <p className={styles.errorMessage}>{message}</p>
        </div>
        {dismissible && onDismiss && (
          <button
            type="button"
            className={styles.closeButton}
            onClick={onDismiss}
            aria-label="Dismiss error"
          >
            ×
          </button>
        )}
      </div>
    </div>
  );
}
