import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import pool from "@/lib/db";

// =========================================
// CONSTANTS
// =========================================

const PAGE_SIZE = 10;
const MAX_PAGE_SIZE = 50;

const VALID_ROLES = ["user", "agent", "admin"];

const VALID_STATUSES = ["pending", "approved", "rejected"];

// =========================================
// GET CACHED ADMIN USERS
// =========================================

export async function getCachedAdminUsers({
  search = "",
  role = "all",
  status = "all",
  page = 1,
  limit = PAGE_SIZE,
} = {}) {
  "use cache";

  cacheLife("minutes");
  cacheTag("admin-users");

  // -----------------------------------------
  // Normalize parameters
  // -----------------------------------------

  const normalizedSearch = String(search).trim().slice(0, 100);

  const normalizedRole = VALID_ROLES.includes(role) ? role : "all";

  const normalizedStatus = VALID_STATUSES.includes(status) ? status : "all";

  const currentPage = Math.max(1, Math.floor(Number(page) || 1));

  const pageSize = Math.min(
    MAX_PAGE_SIZE,
    Math.max(1, Math.floor(Number(limit) || PAGE_SIZE)),
  );

  const offset = (currentPage - 1) * pageSize;

  // -----------------------------------------
  // Build WHERE conditions
  // -----------------------------------------

  const conditions = [];
  const values = [];

  if (normalizedSearch) {
    values.push(`%${normalizedSearch}%`);

    conditions.push(`
      (
        full_name ILIKE $${values.length}
        OR email ILIKE $${values.length}
      )
    `);
  }

  if (normalizedRole !== "all") {
    values.push(normalizedRole);
    conditions.push(`role = $${values.length}`);
  }

  if (normalizedStatus !== "all") {
    values.push(normalizedStatus);
    conditions.push(`account_status = $${values.length}`);
  }

  const whereClause = conditions.length
    ? `WHERE ${conditions.join(" AND ")}`
    : "";

  // -----------------------------------------
  // Fetch total count and users
  // -----------------------------------------

  const countQuery = `
    SELECT COUNT(*)::int AS total
    FROM public.users
    ${whereClause}
  `;

  const usersQuery = `
    SELECT
      id,
      full_name,
      email,
      role,
      account_status,
      created_at,
      updated_at
    FROM public.users
    ${whereClause}
    ORDER BY created_at DESC, id DESC
    LIMIT $${values.length + 1}
    OFFSET $${values.length + 2}
  `;

  const [countResult, usersResult] = await Promise.all([
    pool.query(countQuery, values),
    pool.query(usersQuery, [...values, pageSize, offset]),
  ]);

  const total = countResult.rows[0].total;

  return {
    users: usersResult.rows,

    pagination: {
      total,
      page: currentPage,
      limit: pageSize,
      totalPages: Math.ceil(total / pageSize),
      hasNextPage: currentPage * pageSize < total,
      hasPreviousPage: currentPage > 1,
    },
  };
}

// =========================================
// GET CACHED USER STATISTICS
// =========================================

export async function getCachedAdminUserStats() {
  "use cache";

  cacheLife("minutes");
  cacheTag("admin-users");

  const result = await pool.query(`
    SELECT
      COUNT(*)::int AS total_users,

      COUNT(*) FILTER (
        WHERE account_status = 'pending'
      )::int AS pending_users,

      COUNT(*) FILTER (
        WHERE account_status = 'approved'
      )::int AS approved_users,

      COUNT(*) FILTER (
        WHERE account_status = 'rejected'
      )::int AS rejected_users,

      COUNT(*) FILTER (
        WHERE role = 'agent'
          AND account_status = 'approved'
      )::int AS total_agents,

      COUNT(*) FILTER (
        WHERE role = 'admin'
          AND account_status = 'approved'
      )::int AS total_admins

    FROM public.users
  `);

  return result.rows[0];
}
