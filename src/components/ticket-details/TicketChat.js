"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { useFormStatus } from "react-dom";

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

  const router = useRouter();

  // Handle the server action result directly.
  async function handleSendMessage(previousState, formData) {
    const result = await action(previousState, formData);

    if (result.type === "success") {
      setDraft("");
      router.refresh();
    }

    return result;
  }

  const [state, formAction, isPending] = useActionState(
    handleSendMessage,
    initialState,
  );

  return (
    <div className={styles.chatCard}>
      <div className={styles.messages}>
        {comments.length === 0 ? (
          <div className={styles.emptyState}>
            <h3>No messages yet</h3>
            <p>Start the conversation by sending your first message.</p>
          </div>
        ) : (
          comments.map((comment) => {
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
                    <strong>{isOwnMessage ? "You" : comment.user_name}</strong>

                    <span>{comment.user_role}</span>
                  </div>

                  <p>{comment.message}</p>

                  <time dateTime={comment.created_at}>
                    {formatDate(comment.created_at)}
                  </time>
                </div>
              </article>
            );
          })
        )}
      </div>

      <form action={formAction} className={styles.chatForm}>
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
          />

          <SendButton />
        </div>

        {state.message && (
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
        )}
      </form>
    </div>
  );
}
