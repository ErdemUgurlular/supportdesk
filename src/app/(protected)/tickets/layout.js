import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getCurrentUserData } from "@/lib/dal/dashboard";
import { SuspenseFallback } from "@/components/layout/SuspenseFallback";

async function TicketsLayoutContent({ children }) {
  const user = await getCurrentUserData();

  if (!user) {
    redirect("/login");
  }

  return children;
}

export default function TicketsLayout({ children }) {
  return (
    <Suspense fallback={<SuspenseFallback variant="tickets" />}>
      <TicketsLayoutContent>{children}</TicketsLayoutContent>
    </Suspense>
  );
}
