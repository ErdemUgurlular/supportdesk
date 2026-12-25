import "server-only";
import { canAccessAdminArea } from "@/lib/authorization";
import { getCurrentUserData } from "@/lib/dal/dashboard";
import { normalizePositiveBigIntId } from "@/lib/validation";

// Serialize privilege changes to preserve the last approved administrator.
export const ADMIN_LOCK_ID = 73190421;

export async function requireAdmin() {
  const currentUser = await getCurrentUserData();

  if (!canAccessAdminArea(currentUser)) {
    throw new Error("You are not authorized to perform this action.");
  }

  return currentUser;
}
export function validateUserId(value) {
  const id = normalizePositiveBigIntId(value);
  if (!id) throw new Error("Invalid user ID.");
  return id;
}
