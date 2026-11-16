import DashboardHeader from "@/components/dashboard/DashboardHeader";
import TicketStatistics from "@/components/dashboard/TicketStatistics";
import MyTickets from "@/components/dashboard/MyTickets";
import ResolvedTickets from "@/components/dashboard/ResolvedTickets";

export default function UserDashboard({
  user,
  statistics,
  activeTickets,
  resolvedTickets,
}) {
  return (
    <main>
      <DashboardHeader user={user} />

      <TicketStatistics statistics={statistics} variant="user" />

      <MyTickets
        mode="active"
        tickets={activeTickets}
        totalCount={statistics.active}
      />

      <ResolvedTickets
        tickets={resolvedTickets}
        totalCount={statistics.resolved}
      />
    </main>
  );
}
