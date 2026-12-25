import { Suspense } from "react";
import { redirect } from "next/navigation";

import { getCurrentUserData } from "@/lib/dal/dashboard";
import { SuspenseFallback } from "@/components/layout/SuspenseFallback";

async function AssignedTicketsLayoutContent({ children }) {
  const user = await getCurrentUserData();

  if (!user) {
    redirect("/login");
  }

  if (user.role === "admin") {
    redirect("/admin/tickets");
  }

  if (user.role === "user") {
    redirect("/tickets");
  }

  return <>{children}</>;
}

export default function AssignedTicketsLayout({ children }) {
  return (
    <Suspense fallback={<SuspenseFallback variant="tickets" />}>
      <AssignedTicketsLayoutContent>{children}</AssignedTicketsLayoutContent>
    </Suspense>
  );
}
