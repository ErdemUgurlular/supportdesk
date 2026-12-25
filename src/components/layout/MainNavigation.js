import MainNavigationClient from "./MainNavigationClient";
import { getCurrentUser } from "@/lib/auth";
import { navigationItems } from "@/lib/navigation-items";
import { Suspense } from "react";
import { SuspenseFallback } from "@/components/layout/SuspenseFallback";

async function MainNavigationContent() {
  // Retrieve the authenticated user from the server.
  const user = await getCurrentUser();

  // Determine the navigation role.
  const role = user?.role ?? "guest";

  // Retrieve role-specific navigation links.
  const links = navigationItems[role] ?? navigationItems.guest;

  return (
    <MainNavigationClient 
      user={user} 
      links={links}
    />
  );
}

export default function MainNavigation() {
  return (
    <Suspense fallback={<SuspenseFallback variant="nav" />}>
      <MainNavigationContent />
    </Suspense>
  );
}
