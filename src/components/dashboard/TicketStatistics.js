import styles from "./TicketSection.module.css";

const statConfigs = {
  user: [
    { key: "total", label: "Total Tickets" },
    { key: "resolved", label: "Resolved Tickets" },
    { key: "active", label: "Active Tickets" },
  ],

  agent: [
    { key: "total", label: "Assigned Tickets" },
    { key: "open", label: "Open Tickets" },
    { key: "inProgress", label: "In Progress" },
    { key: "resolved", label: "Resolved Tickets" },
  ],

  admin: [
    { key: "total", label: "Total Tickets" },
    { key: "open", label: "Open Tickets" },
    { key: "inProgress", label: "In Progress" },
    { key: "resolved", label: "Resolved Tickets" },
    { key: "closed", label: "Closed Tickets" },
  ],
};

export default function TicketStatistics({ statistics, variant = "user" }) {
  const statCards = statConfigs[variant] ?? statConfigs.user;

  return (
    <section className={styles.statsGrid} aria-label="Ticket statistics">
      {statCards.map((stat) => (
        <article className={styles.statCard} key={stat.key}>
          <p className={styles.statLabel}>{stat.label}</p>

          <h2 className={styles.statValue}>{statistics[stat.key] ?? 0}</h2>
        </article>
      ))}
    </section>
  );
}
