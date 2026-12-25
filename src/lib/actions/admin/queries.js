"use server";
import { getAdminUsers, getAdminUserStats } from "@/lib/admin-users";
import { requireAdmin } from "./guards";

export async function getAdminUsersData(filters = {}) {
  await requireAdmin();

  return getAdminUsers({
    search: filters.search ?? "",
    role: filters.role ?? "all",
    status: filters.status ?? "all",
    page: filters.page ?? 1,
    limit: 10,
  });
}

export async function getAdminUserStatsData() {
  await requireAdmin();

  return getAdminUserStats();
}
