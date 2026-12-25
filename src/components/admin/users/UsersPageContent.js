"use client";

import { useCallback, useState, useTransition } from "react";

import {
  getAdminUsersData,
  getAdminUserStatsData,
} from "@/lib/actions/admin-actions";

import UsersTable from "./UsersTable";

import { SkeletonUserRow } from "@/components/layout/Skeleton";

import styles from "./UsersPageContent.module.css";

export default function UsersPageContent({
  initialData,
  stats,
  currentUserId,
}) {
  const [usersData, setUsersData] = useState(initialData);
  const [statsData, setStatsData] = useState(stats);

  const [search, setSearch] = useState("");
  const [role, setRole] = useState("all");
  const [status, setStatus] = useState("all");

  const [fetchError, setFetchError] = useState("");

  const [isPending, startTransition] = useTransition();

  const pagination = usersData.pagination;

  // =========================================
  // FETCH USERS
  // =========================================

  const fetchUsers = useCallback(
    (filters = {}) => {
      const nextFilters = {
        search,
        role,
        status,
        page: pagination.page,
        ...filters,
      };

      setFetchError("");

      startTransition(async () => {
        try {
          const data = await getAdminUsersData(nextFilters);

          setUsersData(data);
        } catch (error) {
          console.error("Failed to fetch users:", error);

          setFetchError("Unable to load users. Please try again.");
        }
      });
    },
    [search, role, status, pagination.page],
  );

  // =========================================
  // REFRESH AFTER USER ACTION
  // =========================================

  const refreshAfterMutation = useCallback(async () => {
    setFetchError("");

    const filters = {
      search,
      role,
      status,
      page: pagination.page,
    };

    const [nextStats, firstResult] = await Promise.all([
      getAdminUserStatsData(),
      getAdminUsersData(filters),
    ]);

    let nextUsersData = firstResult;

    // The current page might become invalid if an account
    // no longer matches the selected filters.
    const lastPage = Math.max(1, nextUsersData.pagination.totalPages);

    if (filters.page > lastPage) {
      nextUsersData = await getAdminUsersData({
        ...filters,
        page: lastPage,
      });
    }

    setUsersData(nextUsersData);
    setStatsData(nextStats);
  }, [search, role, status, pagination.page]);

  // =========================================
  // SEARCH
  // =========================================

  function handleSearch(event) {
    const value = event.target.value;

    setSearch(value);

    fetchUsers({
      search: value,
      page: 1,
    });
  }

  // =========================================
  // ROLE FILTER
  // =========================================

  function handleRoleChange(event) {
    const value = event.target.value;

    setRole(value);

    fetchUsers({
      role: value,
      page: 1,
    });
  }

  // =========================================
  // STATUS FILTER
  // =========================================

  function handleStatusChange(event) {
    const value = event.target.value;

    setStatus(value);

    fetchUsers({
      status: value,
      page: 1,
    });
  }

  // =========================================
  // PAGINATION
  // =========================================

  function handlePageChange(page) {
    fetchUsers({ page });
  }

  return (
    <section className={styles.container}>
      {/* HEADER */}

      <header className={styles.header}>
        <div>
          <h1>User Management</h1>

          <p>Manage registered users, account approvals, and permissions.</p>
        </div>
      </header>

      {/* STATISTICS */}

      <div className={styles.statsGrid}>
        <StatCard
          label="Total Users"
          value={statsData.total_users}
          icon="users"
        />

        <StatCard
          label="Pending"
          value={statsData.pending_users}
          icon="clock"
        />

        <StatCard
          label="Approved"
          value={statsData.approved_users}
          icon="user-check"
        />

        <StatCard
          label="Rejected"
          value={statsData.rejected_users}
          icon="user-x"
        />
      </div>

      {/* USERS SECTION */}

      <div className={styles.usersSection}>
        <div className={styles.sectionHeader}>
          <div>
            <h2>Registered Users</h2>

            <p>{pagination.total} accounts found</p>
          </div>
        </div>

        {/* FILTERS */}

        <div className={styles.filters}>
          <div className={styles.searchWrapper}>
            <span className={styles.searchIcon}>⌕</span>

            <input
              type="search"
              placeholder="Search by name or email..."
              value={search}
              onChange={handleSearch}
            />
          </div>

          <select
            value={role}
            onChange={handleRoleChange}
            aria-label="Filter by role"
          >
            <option value="all">All roles</option>
            <option value="user">Users</option>
            <option value="agent">Agents</option>
            <option value="admin">Admins</option>
          </select>

          <select
            value={status}
            onChange={handleStatusChange}
            aria-label="Filter by account status"
          >
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        {/* ERROR */}

        {fetchError && (
          <p className={styles.fetchError} role="alert">
            {fetchError}
          </p>
        )}

        {/* TABLE */}

        <div className={isPending ? styles.loading : ""}>
          {isPending && usersData.users.length === 0 ? (
            <div className={styles.skeletonTable}>
              {[...Array(5)].map((_, i) => (
                <SkeletonUserRow key={i} />
              ))}
            </div>
          ) : (
            <UsersTable
              users={usersData.users}
              currentUserId={currentUserId}
              onUserChanged={refreshAfterMutation}
            />
          )}
        </div>

        {/* PAGINATION */}

        <div className={styles.pagination}>
          <span>
            Page {pagination.page} of {Math.max(1, pagination.totalPages)}
          </span>

          <div>
            <button
              type="button"
              disabled={!pagination.hasPreviousPage || isPending}
              onClick={() => handlePageChange(pagination.page - 1)}
            >
              Previous
            </button>

            <button
              type="button"
              disabled={!pagination.hasNextPage || isPending}
              onClick={() => handlePageChange(pagination.page + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

// =========================================
// STATISTICS CARD
// =========================================

function StatCard({ label, value, icon }) {
  return (
    <div className={styles.statCard}>
      <div className={styles.statIcon} data-icon={icon}>
        {icon === "users" && "♙"}
        {icon === "clock" && "◷"}
        {icon === "user-check" && "✓"}
        {icon === "user-x" && "×"}
      </div>

      <div>
        <p>{label}</p>
        <h3>{value}</h3>
      </div>
    </div>
  );
}
