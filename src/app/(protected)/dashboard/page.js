import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getDashboardData } from "@/lib/dal/dashboard";

import UserDashboard from "@/components/dashboard/user/UserDashboard";
import AgentDashboard from "@/components/dashboard/agent/AgentDashboard";
import AdminDashboard from "@/components/dashboard/admin/AdminDashboard";
import { SuspenseFallback } from "@/components/layout/SuspenseFallback";

async function DashboardPageContent() {
  // Retrieve request-cached dashboard data.
  const data = await getDashboardData();

  if (!data) {
    redirect("/login");
  }

  // Render the appropriate dashboard for the authenticated role.
  switch (data.user.role) {
    case "user":
      return (
        <UserDashboard
          user={data.user}
          statistics={data.statistics}
          activeTickets={data.activeTickets}
          resolvedTickets={data.resolvedTickets}
        />
      );

    case "agent":
      return (
        <AgentDashboard
          user={data.user}
          statistics={data.statistics}
          recentTickets={data.recentTickets}
        />
      );

    case "admin":
      return (
        <AdminDashboard
          user={data.user}
          statistics={data.statistics}
          recentTickets={data.recentTickets}
        />
      );

    default:
      redirect("/");
  }
}

export default async function DashboardPage() {
  return (
    <Suspense fallback={<SuspenseFallback variant="dashboard" />}>
      <DashboardPageContent />
    </Suspense>
  );
}
