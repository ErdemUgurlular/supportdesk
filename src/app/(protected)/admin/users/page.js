import { Suspense } from "react";
import { redirect } from "next/navigation";

import { getCurrentUserData } from "@/lib/dal/dashboard";
import { canAccessAdminArea } from "@/lib/authorization";

import { getAdminUsers, getAdminUserStats } from "@/lib/admin-users";

import UsersPageContent from "@/components/admin/users/UsersPageContent";
import { SuspenseFallback } from "@/components/layout/SuspenseFallback";

async function AdminUsersPageContent() {
  // Retrieve the current authenticated user.
  const currentUser = await getCurrentUserData();

  // Authentication check.
  if (!currentUser) {
    redirect("/login");
  }

  // Authorization check before retrieving administrator data.
  if (!canAccessAdminArea(currentUser)) {
    redirect("/dashboard");
  }

  const [usersData, stats] = await Promise.all([
    getAdminUsers(),
    getAdminUserStats(),
  ]);

  return (
    <UsersPageContent
      initialData={usersData}
      stats={stats}
      currentUserId={currentUser.id}
    />
  );
}

export default function AdminUsersPage() {
  return (
    <Suspense fallback={<SuspenseFallback variant="users" />}>
      <AdminUsersPageContent />
    </Suspense>
  );
}
