import { connection } from "next/server";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth";
import { canAccessAdminArea } from "@/lib/authorization";

export default async function AdminOnly({ children }) {
  // Ensure request-time rendering.
  await connection();

  const user = await getCurrentUser();

  // 1. Authentication check.
  if (!user) {
    redirect("/login");
  }

  // 2. Authorization check.
  if (!canAccessAdminArea(user)) {
    redirect("/dashboard");
  }

  // 3. Render administrator content.
  return children;
}
