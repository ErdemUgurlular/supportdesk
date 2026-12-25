"use client";

import { useState, useTransition } from "react";

import {
  updateAccountStatus,
  updateUserRole,
  deleteUser,
} from "@/lib/actions/admin-actions";

import { useNotifications } from "@/lib/notifications";

import styles from "./UserActions.module.css";

const ROLE_LABELS = {
  user: "User",
  agent: "Agent",
  admin: "Admin",
};

export default function UserActions({ user, currentUserId, onChanged }) {
  const [confirmation, setConfirmation] = useState(null);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [isPending, startTransition] = useTransition();
  const { showNotification } = useNotifications();

  // =========================================
  // OPEN CONFIRMATION
  // =========================================

  function requestAction(action) {
    setError("");
    setMessage("");
    setConfirmation(action);
  }

  // =========================================
  // EXECUTE CONFIRMED ACTION
  // =========================================

  function handleConfirm() {
    if (!confirmation) return;

    startTransition(async () => {
      setError("");
      setMessage("");

      let result;

      try {
        if (confirmation.type === "status") {
          result = await updateAccountStatus(user.id, confirmation.value);
        }

        if (confirmation.type === "role") {
          result = await updateUserRole(user.id, confirmation.value);
        }

        if (confirmation.type === "delete") {
          result = await deleteUser(user.id);
        }
      } catch (error) {
        setError(error.message || "Something went wrong.");
        showNotification({
          type: "error",
          message: error.message || "Something went wrong.",
        });
        return;
      }

      setConfirmation(null);
      setMessage(result.message);

      // Show notification
      if (result.type === "success") {
        showNotification({
          type: "success",
          message: result.message,
        });
      } else if (result.type === "error") {
        showNotification({
          type: "error",
          message: result.message,
        });
      }

      // Refresh the current filters and statistics.
      try {
        await onChanged?.();
      } catch {
        setError(
          "The action succeeded, but refreshing the user list failed. Please refresh the page.",
        );
      }
    });
  }

  // =========================================
  // DIALOG CONTENT
  // =========================================

  function getConfirmationContent() {
    if (!confirmation) return null;

    // =========================================
    // DELETE ACCOUNT
    // =========================================

    if (confirmation.type === "delete") {
      return {
        title: "Delete User Account?",
        description:
          `Are you sure you want to permanently delete ${user.full_name}'s account? ` +
          "Their account information and active sessions will be removed. " +
          "This action cannot be undone.",
        buttonLabel: "Delete Account",
      };
    }

    // =========================================
    // ACCOUNT STATUS
    // =========================================

    if (confirmation.type === "status") {
      if (confirmation.value === "approved") {
        return {
          title: "Approve Account?",
          description:
            `Are you sure you want to approve ${user.full_name}? ` +
            "They will be able to sign in and submit support tickets. Existing sessions will be revoked.",
          buttonLabel: "Approve Account",
        };
      }

      return {
        title: "Reject Account?",
        description:
          `Are you sure you want to reject ${user.full_name}? ` +
          "Their existing sessions will be revoked.",
        buttonLabel: "Reject Account",
      };
    }

    // =========================================
    // CHANGE USER ROLE
    // =========================================

    if (confirmation.type === "role") {
      return {
        title: "Change User Role?",
        description:
          `Change ${user.full_name}'s role from ` +
          `${ROLE_LABELS[user.role] ?? "Unknown"} to ` +
          `${ROLE_LABELS[confirmation.value] ?? "Unknown"}? ` +
          "Their existing sessions will be revoked.",
        buttonLabel: "Change Role",
      };
    }

    return null;
  }

  const dialogContent = getConfirmationContent();

  return (
    <div className={styles.container}>
      {/* ACTIONS */}

      <div className={styles.actions}>
        {user.account_status === "pending" && (
          <>
            <button
              type="button"
              className={styles.approveButton}
              disabled={isPending}
              onClick={() =>
                requestAction({
                  type: "status",
                  value: "approved",
                })
              }
            >
              Approve
            </button>

            <button
              type="button"
              className={styles.rejectButton}
              disabled={isPending}
              onClick={() =>
                requestAction({
                  type: "status",
                  value: "rejected",
                })
              }
            >
              Reject
            </button>
          </>
        )}

        {user.account_status === "rejected" && (
          <button
            type="button"
            className={styles.approveButton}
            disabled={isPending}
            onClick={() =>
              requestAction({
                type: "status",
                value: "approved",
              })
            }
          >
            Approve
          </button>
        )}

        {user.account_status === "approved" && (
          <select
            value={user.role}
            disabled={isPending}
            aria-label={`Change role for ${user.full_name}`}
            onChange={(event) => {
              const newRole = event.target.value;

              if (newRole === user.role) return;

              requestAction({
                type: "role",
                value: newRole,
              });
            }}
          >
            {Object.entries(ROLE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        )}

        {String(user.id) !== String(currentUserId) && (
          <button
            type="button"
            className={styles.deleteButton}
            disabled={isPending}
            onClick={() =>
              requestAction({
                type: "delete",
              })
            }
          >
            Delete
          </button>
        )}

        {isPending && <span className={styles.loading}>Updating...</span>}
      </div>

      {/* SUCCESS / ERROR MESSAGES */}

      {message && (
        <p className={styles.successMessage} role="status">
          {message}
        </p>
      )}

      {error && (
        <p className={styles.errorMessage} role="alert">
          {error}
        </p>
      )}

      {/* CONFIRMATION DIALOG */}

      {confirmation && dialogContent && (
        <div className={styles.overlay}>
          <div
            className={styles.dialog}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="user-action-title"
            aria-describedby="user-action-description"
          >
            <h3 id="user-action-title">{dialogContent.title}</h3>

            <p id="user-action-description">{dialogContent.description}</p>

            <div className={styles.dialogActions}>
              <button
                type="button"
                className={styles.cancelButton}
                disabled={isPending}
                onClick={() => setConfirmation(null)}
              >
                Cancel
              </button>

              <button
                type="button"
                className={
                  confirmation.type === "delete" ||
                  (confirmation.type === "status" &&
                    confirmation.value === "rejected")
                    ? styles.rejectButton
                    : styles.confirmButton
                }
                disabled={isPending}
                onClick={handleConfirm}
              >
                {isPending ? "Updating..." : dialogContent.buttonLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
