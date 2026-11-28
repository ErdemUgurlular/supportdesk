import Link from "next/link";

import DashboardHeader from "@/components/dashboard/DashboardHeader";
import TicketStatistics from "@/components/dashboard/TicketStatistics";
import MyTickets from "@/components/dashboard/MyTickets";

import styles from "../RoleDashboard.module.css";

export default function AdminDashboard({ user, statistics, recentTickets }) {
  return (
    <main className={styles.dashboard}>
      <DashboardHeader user={user} />

      <TicketStatistics statistics={statistics} variant="admin" />

      <MyTickets
        mode="all"
        tickets={recentTickets}
        totalCount={statistics.total}
      />

      <section className={styles.quickLinks}>
        <h2>Administration</h2>

        <div className={styles.quickLinkGrid}>
          <Link href="/admin/users" className={styles.quickLinkCard}>
            <h3>Manage Users</h3>
            <p>View and manage system users and support agents.</p>
          </Link>

          <Link href="/admin/reports" className={styles.quickLinkCard}>
            <h3>Reports</h3>
            <p>Review ticket statistics and system activity.</p>
          </Link>

          <Link href="/admin/tickets" className={styles.quickLinkCard}>
            <h3>All Tickets</h3>
            <p>View and manage all submitted tickets.</p>
          </Link>
        </div>
      </section>
    </main>
  );
}
