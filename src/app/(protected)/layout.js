import { Suspense } from "react";
import ProtectedGate from "@/components/auth/ProtectedGate";
import KeyboardShortcutsProvider from "@/components/layout/KeyboardShortcutsProvider";
import { getCurrentUser } from "@/lib/auth";
import { SuspenseFallback } from "@/components/layout/SuspenseFallback";

// Protected routes require request-time rendering.

export default async function ProtectedLayout({ children }) {
  const user = await getCurrentUser();
  const isAdmin = user?.role === "admin";

  return (
    <Suspense fallback={<SuspenseFallback variant="default" />}>
      <KeyboardShortcutsProvider isAdmin={isAdmin}>
        <ProtectedGate>{children}</ProtectedGate>
      </KeyboardShortcutsProvider>
    </Suspense>
  );
}
