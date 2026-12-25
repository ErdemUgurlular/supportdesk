import { connection } from "next/server";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth";
import { canAccessProtectedRoutes } from "@/lib/authorization";

import SessionRefresher from "@/components/auth/SessionRefresher";
import MainNavigation from "@/components/layout/MainNavigation";

export default async function ProtectedGate({ children }) {
  // Ensure request-time rendering.
  await connection();

  // 1. Authenticate the current user.
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  // 2. Validate the user's role.
  if (!canAccessProtectedRoutes(user)) {
    redirect("/");
  }

  // 3. Render protected content.
  return (
    <>
      <SessionRefresher />
      <a className="skip-navigation" href="#workspace">
        Skip to content
      </a>
      <MainNavigation />
      <div id="workspace" tabIndex={-1}>
        {children}
      </div>
    </>
  );
}
