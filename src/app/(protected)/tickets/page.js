import { connection } from "next/server";
import { Suspense } from "react";

import { getTicketsForCurrentUser } from "@/lib/dal/tickets-for-current-user";
import { getFilteredTickets } from "@/lib/tickets/ticket-filters";

import TicketsPageContent from "@/components/tickets/TicketsPageContent";

async function TicketsContent({ searchParams }) {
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
    <TicketsPageContent
      heading="My Tickets"
      description="View and track your support requests."
      tickets={tickets}
      totalTickets={totalTickets}
      currentPage={currentPage}
      totalPages={totalPages}
    />
  );
}

export default function TicketsPage({ searchParams }) {
  return (
    <Suspense fallback={<p>Loading tickets...</p>}>
      <TicketsContent searchParams={searchParams} />
    </Suspense>
  );
}
