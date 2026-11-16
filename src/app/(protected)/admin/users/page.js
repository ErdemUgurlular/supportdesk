import { redirect } from "next/navigation";

import { getCurrentUserData } from "@/lib/dal/dashboard";

import {
  getCachedAdminUsers,
  getCachedAdminUserStats,
} from "@/lib/admin-users";

import UsersPageContent from "@/components/admin/users/UsersPageContent";
import { Suspense } from "react";

async function AdminUsersPageContent() {
  const currentUser = await getCurrentUserData();

  if (!currentUser || currentUser.role !== "admin") {
    redirect("/");
  }

  const [usersData, stats] = await Promise.all([
    getCachedAdminUsers(),
    getCachedAdminUserStats(),
  ]);

  return (
    <UsersPageContent
      initialData={usersData}
      stats={stats}
      currentUserId={currentUser.id}
    />
  );
}

export default async function AdminUsersPage() {
  return (
    <Suspense>
      <AdminUsersPageContent />
    </Suspense>
  );
}
