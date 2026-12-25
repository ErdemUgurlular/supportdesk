import { connection } from "next/server";
import { Suspense } from "react";

import { getTicketsForCurrentUser } from "@/lib/dal/tickets-for-current-user";
import { getFilteredTickets } from "@/lib/tickets/ticket-filters";

import TicketList from "@/components/tickets/TicketList";
import { SuspenseFallback } from "@/components/layout/SuspenseFallback";

async function AssignedTicketsContent({ searchParams }) {
  await connection();

  // Retrieve all tickets assigned to the current agent.
  const result = await getTicketsForCurrentUser({
    search: "",
    status: "all",
    priority: "all",
    sort: "newest",
    page: 1,
    paginate: false,
  });

  // Apply shared filtering, sorting, and pagination.
  const { tickets, totalTickets, currentPage, totalPages } =
    await getFilteredTickets(result.tickets, searchParams);

  return (
    <TicketList
      heading="Assigned Tickets"
      description="View and manage the support tickets assigned to you."
      tickets={tickets}
      totalTickets={totalTickets}
      currentPage={currentPage}
      totalPages={totalPages}
    />
  );
}

export default function AssignedTicketsPage({ searchParams }) {
  return (
    <Suspense fallback={<SuspenseFallback variant="tickets" />}>
      <AssignedTicketsContent searchParams={searchParams} />
    </Suspense>
  );
}
