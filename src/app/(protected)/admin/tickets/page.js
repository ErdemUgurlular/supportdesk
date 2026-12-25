import { connection } from "next/server";
import { Suspense } from "react";

import { getTicketsForCurrentUser } from "@/lib/dal/tickets-for-current-user";
import { getFilteredTickets } from "@/lib/tickets/ticket-filters";

import TicketList from "@/components/tickets/TicketList";
import { SuspenseFallback } from "@/components/layout/SuspenseFallback";

async function AdminTicketsContent({ searchParams }) {
  await connection();

  const result = await getTicketsForCurrentUser({
    search: "",
    status: "all",
    priority: "all",
    sort: "newest",
    page: 1,
    paginate: false,
  });

  const { tickets, totalTickets, currentPage, totalPages } =
    await getFilteredTickets(result.tickets, searchParams);

  return (
    <TicketList
      heading="All Support Tickets"
      description="View, filter and monitor all SupportDesk tickets."
      tickets={tickets}
      totalTickets={totalTickets}
      currentPage={currentPage}
      totalPages={totalPages}
    />
  );
}

export default function AdminTicketsPage({ searchParams }) {
  return (
    <Suspense fallback={<SuspenseFallback variant="tickets" />}>
      <AdminTicketsContent searchParams={searchParams} />
    </Suspense>
  );
}
