import { Suspense } from "react";

import { getReportedTickets } from "@/lib/dal/ticket-reports";

import ReportedTickets from "@/components/admin/reports/ReportedTickets";

async function AdminReportsPageContent() {
  const tickets = await getReportedTickets();

  return <ReportedTickets tickets={tickets} />;
}

export default async function AdminReportsPage() {
  return (
    <Suspense>
      <AdminReportsPageContent />
    </Suspense>
  );
}
