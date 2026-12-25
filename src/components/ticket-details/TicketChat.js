"use client";

import { useActionState, useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useFormStatus } from "react-dom";

import { useNotifications } from "@/lib/notifications";
import { sanitizeText, detectXSS } from "@/lib/security";

import styles from "./TicketChat.module.css";

const initialState = {
  message: null,
  type: null,
};

function SendButton() {
  const { pending } = useFormStatus();

  return (
    <button type="submit" disabled={pending} className={styles.sendButton}>
      {pending ? "Sending..." : "Send Message"}
    </button>
  );
}

function formatDate(value) {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function TicketChat({ comments, currentUserId, action }) {
  const [draft, setDraft] = useState("");
  const [xssError, setXssError] = useState(null);
  const messagesRef = useRef(null);
  const formRef = useRef(null);

  const router = useRouter();
  const { showNotification } = useNotifications();

  useEffect(() => {
    const list = messagesRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [comments.length]);

  async function handleSendMessage(previousState, formData) {
    const message = String(formData.get("message") ?? "").trim();

    // Empty message check
    if (!message) {
      showNotification({
        type: "error",
        message: "Please enter a message before sending.",
      });
      return previousState;
    }

    // XSS detection before sending
    const xssWarning = detectXSS(message);
    if (xssWarning) {
      setXssError(xssWarning);
      showNotification({
        type: "error",
        message: xssWarning,
      });
      return previousState;
    }

    try {
      const result = await action(previousState, formData);

      if (result.type === "success") {
        setDraft("");
        router.refresh();
        showNotification({
          type: "success",
          message: result.message ?? "Message sent successfully.",
        });
      } else if (result.type === "error") {
        showNotification({
          type: "error",
          message: result.message ?? "Unable to send your message.",
        });
      }

      return result;
    } catch (error) {
      // Server-side XSS detection or other error
      showNotification({
        type: "error",
        message: error.message || "Unable to send your message.",
      });
      return previousState;
    }
  }

  const [state, formAction, isPending] = useActionState(
    handleSendMessage,
    initialState,
  );

  const handleKeyDown = (event) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      if (draft.trim()) {
        const xssWarning = detectXSS(draft);
        if (xssWarning) {
          setXssError(xssWarning);
          showNotification({
            type: "error",
            message: xssWarning,
          });
          return;
        }
        formRef.current?.requestSubmit();
      }
    }
  };

  return (
    <div className={styles.chatCard}>
      <div
        ref={messagesRef}
        className={styles.messages}
        role="log"
        aria-label="Ticket messages"
        tabIndex={0}
      >
        {comments.length === 0 ? (
          <div className={styles.emptyState}>
            <h3>No messages yet</h3>
            <p>Start the conversation by sending your first message.</p>
          </div>
        ) : (
          <>
            {comments.map((comment) => {
              const isOwnMessage =
                String(comment.user_id) === String(currentUserId);

              return (
                <article
                  key={comment.id}
                  className={`${styles.messageRow} ${
                    isOwnMessage ? styles.ownMessageRow : styles.otherMessageRow
                  }`}
                >
                  <div
                    className={`${styles.messageBubble} ${
                      isOwnMessage ? styles.ownMessage : styles.otherMessage
                    }`}
                  >
                    <div className={styles.messageHeader}>
                      <strong>
                        {isOwnMessage ? "You" : sanitizeText(comment.user_name)}
                      </strong>
                      <span>{sanitizeText(comment.user_role)}</span>
                    </div>
                    <p className={styles.messageText}>
                      {sanitizeText(comment.message)}
                    </p>
                    <time dateTime={comment.created_at}>
                      {formatDate(comment.created_at)}
                    </time>
                  </div>
                </article>
              );
            })}
          </>
        )}
      </div>

      <form ref={formRef} action={formAction} className={styles.chatForm}>
        <div className={styles.inputWrapper}>
          <textarea
            name="message"
            placeholder="Write a message..."
            rows={3}
            maxLength={5000}
            required
            disabled={isPending}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={handleKeyDown}
            className={xssError ? styles.error : ""}
            aria-label="Public reply"
          />

          {xssError && <p className={styles.fieldError}>{xssError}</p>}

          <SendButton />
        </div>

        {state.message && (
          <div className={styles.messageRow}>
            <p
              className={
                state.type === "error"
                  ? styles.errorMessage
                  : styles.successMessage
              }
              role={state.type === "error" ? "alert" : "status"}
            >
              {state.message}
            </p>
          </div>
        )}
      </form>
    </div>
  );
}
