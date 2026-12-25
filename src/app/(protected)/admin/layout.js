import { Suspense } from "react";

import AdminOnly from "@/components/auth/AdminOnly";
import { SuspenseFallback } from "@/components/layout/SuspenseFallback";

export default function AdminLayout({ children }) {
  return (
    <Suspense fallback={<SuspenseFallback variant="admin" />}>
      <AdminOnly>{children}</AdminOnly>
    </Suspense>
  );
}
