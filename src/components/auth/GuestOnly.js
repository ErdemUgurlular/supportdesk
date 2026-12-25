import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { SuspenseFallback } from "@/components/layout/SuspenseFallback";
import { getCurrentUser } from "@/lib/auth";
import { canAccessProtectedRoutes } from "@/lib/authorization";

async function GuestOnlyContent({ children }) {
  await connection();

  const user = await getCurrentUser();

  // Authenticated users shouldn't access guest-only pages.
  if (user) {
    if (canAccessProtectedRoutes(user)) {
      redirect("/dashboard");
    }

    redirect("/");
  }

  // No authenticated user: render the public page.
  return children;
}

export default function GuestOnly({ children }) {
  return (
    <Suspense fallback={<SuspenseFallback variant="guest" />}>
      <GuestOnlyContent>{children}</GuestOnlyContent>
    </Suspense>
  );
}
