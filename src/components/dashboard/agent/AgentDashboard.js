import DashboardHeader from "@/components/dashboard/DashboardHeader";
import TicketStatistics from "@/components/dashboard/TicketStatistics";
import MyTickets from "@/components/dashboard/MyTickets";

import styles from "../RoleDashboard.module.css";

export default function AgentDashboard({ user, statistics, recentTickets }) {
  return (
    <main className={styles.dashboard}>
      <DashboardHeader user={user} />

      <TicketStatistics statistics={statistics} variant="agent" />

      <MyTickets
        mode="assigned"
        tickets={recentTickets}
        totalCount={statistics.total}
      />
    </main>
  );
}
