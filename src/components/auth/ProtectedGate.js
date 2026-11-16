import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getCurrentUser } from "@/lib/auth";

import MainNavigation from "@/components/layout/MainNavigation";

const ALLOWED_ROLES = ["user", "agent", "admin"];

async function ProtectedGateContent({ children }) {
  // Ensure request-time rendering.
  await connection();

  // 1. Authenticate the current user.
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  // 2. Validate the user's role.
  if (!ALLOWED_ROLES.includes(user.role)) {
    redirect("/");
  }

  // 3. Render protected content.
  return (
    <>
      <MainNavigation />
      {children}
    </>
  );
}

export default function ProtectedGate({ children }) {
  return (
    <Suspense fallback={<p>Checking your session...</p>}>
      <ProtectedGateContent>{children}</ProtectedGateContent>
    </Suspense>
  );
}
