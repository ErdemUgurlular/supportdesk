import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { canCreateTicket } from "@/lib/authorization";
import Form from "@/components/form/Form.js";

import { createTicketAction } from "@/lib/actions/ticket-actions";
import { ticketFormElements } from "@/lib/form-elements/new-ticket-form-elements";

import styles from "./page.module.css";

export default async function NewTicketPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canCreateTicket(user)) redirect("/dashboard");

  return (
    <div className={styles.page}>
      <Form
        headerTitle="Create a New Ticket"
        headerMessage="Describe your issue and our support team will help you resolve it."
        action={createTicketAction}
        formElements={ticketFormElements}
        submitMessage="Create Ticket"
        footerText="Need to check an existing request?"
        footerHref="/tickets"
        footerLabel="View My Tickets"
        wide
      />
    </div>
  );
}
