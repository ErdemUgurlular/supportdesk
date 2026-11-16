import TicketList from "@/components/tickets/TicketList";

export default function TicketsPageContent({
  heading,
  description,
  tickets,
  totalTickets,
  currentPage,
  totalPages,
}) {
  return (
    <TicketList
      heading={heading}
      description={description}
      tickets={tickets}
      totalTickets={totalTickets}
      currentPage={currentPage}
      totalPages={totalPages}
    />
  );
}
