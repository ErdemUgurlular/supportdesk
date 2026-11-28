import styles from "./UsersTable.module.css";

const roleLabels = {
  user: "User",
  agent: "Agent",
  admin: "Admin",
};

export default function UserRoleBadge({ role }) {
  return (
    <span className={`${styles.badge} ${styles[`role_${role}`] || ""}`}>
      {roleLabels[role] ?? role}
    </span>
  );
}
