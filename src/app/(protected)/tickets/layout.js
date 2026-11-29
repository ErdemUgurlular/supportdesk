import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getCurrentUserData } from "@/lib/dal/dashboard";

async function TicketsLayoutContent({ children }) {
  const user = await getCurrentUserData();

  if (!user) {
    redirect("/login");
  }

  return children;
}

export default function TicketsLayout({ children }) {
  return (
    <Suspense fallback={<p>Loading Tickets page...</p>}>
      <TicketsLayoutContent>{children}</TicketsLayoutContent>
    </Suspense>
  );
}
