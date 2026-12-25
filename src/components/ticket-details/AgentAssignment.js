"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useFormStatus } from "react-dom";

import { useNotifications } from "@/lib/notifications";

import styles from "./AgentAssignment.module.css";

const initialState = {
  message: null,
  type: null,
};

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button type="submit" className={styles.submitButton} disabled={pending}>
      {pending ? "Updating..." : "Save Assignment"}
    </button>
  );
}

export default function AgentAssignment({ agents, currentAssignedId, action }) {
  const [state, formAction] = useActionState(action, initialState);

  const router = useRouter();
  const { showNotification } = useNotifications();

  // Refresh server-rendered ticket details after a successful assignment.
  useEffect(() => {
    if (state.type === "success") {
      showNotification({
        type: "success",
        message: state.message ?? "Ticket assigned successfully.",
      });
      router.refresh();
    } else if (state.type === "error") {
      showNotification({
        type: "error",
        message: state.message ?? "Unable to update ticket assignment.",
      });
    }
  }, [state, router, showNotification]);

  return (
    <section className={styles.assignmentCard}>
      <div className={styles.header}>
        <div>
          <h3>Assign Support Agent</h3>
          <p>Choose an approved agent to handle this ticket.</p>
        </div>
      </div>

      <form action={formAction} className={styles.form}>
        <div className={styles.field}>
          <label htmlFor="assignedTo">Available Agents</label>

          <select
            key={currentAssignedId ?? "unassigned"}
            id="assignedTo"
            name="assignedTo"
            defaultValue={currentAssignedId ?? ""}
          >
            <option value="">Unassigned</option>

            {agents.map((agent) => (
              <option key={agent.id} value={agent.id}>
                {agent.name}
              </option>
            ))}
          </select>
        </div>

        <SubmitButton />
      </form>

      {state.message && (
        <p
          className={
            state.type === "error" ? styles.errorMessage : styles.successMessage
          }
          role={state.type === "error" ? "alert" : "status"}
        >
          {state.message}
        </p>
      )}
    </section>
  );
}
