import UserStatusBadge from "./UserStatusBadge";
import UserRoleBadge from "./UserRoleBadge";
import UserActions from "./UserActions";

import { sanitizeText } from "@/lib/security.server";

import styles from "./UsersTable.module.css";

export default function UsersTable({ users, currentUserId, onUserChanged }) {
  if (!users.length) {
    return (
      <div className={styles.emptyState}>
        <h3>No users found</h3>
        <p>Try changing your search or filters.</p>
      </div>
    );
  }

  return (
    <div className={styles.tableWrapper}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>User</th>
            <th>Role</th>
            <th>Account Status</th>
            <th>Registered</th>
            <th>Actions</th>
          </tr>
        </thead>

        <tbody>
          {users.map((user) => (
            <tr key={user.id}>
              <td>
                <div className={styles.userInfo}>
                  <div className={styles.avatar}>
                    {user.full_name
                      .split(" ")
                      .slice(0, 2)
                      .map((part) => part[0])
                      .join("")
                      .toUpperCase()}
                  </div>

                  <div>
                    <strong>{sanitizeText(user.full_name)}</strong>
                    <span>{sanitizeText(user.email)}</span>
                  </div>
                </div>
              </td>

              <td>
                <UserRoleBadge role={user.role} />
              </td>

              <td>
                <UserStatusBadge status={user.account_status} />
              </td>

              <td>
                {new Date(user.created_at).toLocaleDateString("en-GB", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })}
              </td>

              <td>
                <UserActions
                  user={user}
                  currentUserId={currentUserId}
                  onChanged={onUserChanged}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
