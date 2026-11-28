import { notFound } from "next/navigation";

import { getTicketDetailsForCurrentUser } from "@/lib/dal/ticket-details";

import {
  addTicketCommentAction,
  deleteTicketAction,
  assignTicketAction,
  reportTicketAction,
  updateTicketStatusAction,
} from "@/lib/actions/ticket-details-actions";

import TicketDetails from "@/components/ticket-details/TicketDetails";
import { Suspense } from "react";

async function TicketDetailsPageContent({ params }) {
  const { ticketId } = await params;

  const data = await getTicketDetailsForCurrentUser(ticketId);

  if (!data) {
    notFound();
  }

  const updateAssignmentAction = assignTicketAction.bind(null, data.ticket.id);

  const reportAction = reportTicketAction.bind(null, data.ticket.id);

  const sendMessageAction = addTicketCommentAction.bind(null, data.ticket.id);

  const removeTicketAction = deleteTicketAction.bind(null, data.ticket.id);

  const statusAction = updateTicketStatusAction.bind(null, data.ticket.id);

  return (
    <TicketDetails
      ticket={data.ticket}
      comments={data.comments}
      currentUser={data.currentUser}
      agents={data.agents}
      sendMessageAction={sendMessageAction}
      deleteTicketAction={removeTicketAction}
      assignTicketAction={updateAssignmentAction}
      reportTicketAction={reportAction}
      updateTicketStatusAction={statusAction}
    />
  );
}

export default async function TicketDetailsPage({ params }) {
  return (
    <Suspense fallback={<p>Loading details...</p>}>
      <TicketDetailsPageContent params={params} />
    </Suspense>
  );
}
