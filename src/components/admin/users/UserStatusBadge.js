import styles from "./UsersTable.module.css";

const statusLabels = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
};

export default function UserStatusBadge({ status }) {
  return (
    <span className={`${styles.badge} ${styles[status] || ""}`}>
      {statusLabels[status] ?? status}
    </span>
  );
}
