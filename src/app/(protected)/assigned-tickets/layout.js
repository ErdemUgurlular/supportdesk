import { Suspense } from "react";
import { redirect } from "next/navigation";

import { getCurrentUserData } from "@/lib/dal/dashboard";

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
    <Suspense>
      <AssignedTicketsLayoutContent>{children}</AssignedTicketsLayoutContent>
    </Suspense>
  );
}
