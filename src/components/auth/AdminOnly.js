import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getCurrentUser } from "@/lib/auth";

async function AdminOnlyContent({ children }) {
  await connection();

  const user = await getCurrentUser();

  // Authentication check.
  if (!user) {
    redirect("/login");
  }

  // Authorization check.
  if (user.role !== "admin") {
    redirect("/dashboard");
  }

  return children;
}

export default function AdminOnly({ children }) {
  return (
    <Suspense fallback={<p>Verifying permissions...</p>}>
      <AdminOnlyContent>{children}</AdminOnlyContent>
    </Suspense>
  );
}
