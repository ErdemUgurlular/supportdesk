import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import pool from "@/lib/db";
import { emailMayExist, rememberEmail } from "@/lib/email-bloom";

// =========================================
// EMAIL EXISTENCE
// =========================================

export async function emailExists(email) {
  const normalizedEmail = email.trim().toLowerCase();

  // Step 1: Bloom Filter check.
  const mightExist = await emailMayExist(normalizedEmail);

  if (!mightExist) {
    return false;
  }

  // Step 2: Exact PostgreSQL check.
  const result = await pool.query(
    `
      SELECT EXISTS (
        SELECT 1
        FROM public.users
        WHERE LOWER(email) = LOWER($1)
      ) AS email_exists
    `,
    [normalizedEmail],
  );

  return result.rows[0].email_exists;
}

// =========================================
// CREATE PENDING USER
// =========================================

export async function createPendingUser({ fullName, email, passwordHash }) {
  const normalizedEmail = email.trim().toLowerCase();

  const result = await pool.query(
    `
      INSERT INTO public.users (
        full_name,
        email,
        password_hash,
        role,
        account_status
      )
      VALUES ($1, $2, $3, 'user', 'pending')
      RETURNING
        id,
        full_name,
        email,
        role,
        account_status,
        created_at
    `,
    [fullName.trim(), normalizedEmail, passwordHash],
  );

  // Update Bloom Filter after successful registration.
  rememberEmail(normalizedEmail);

  return result.rows[0];
}

// =========================================
// GET USER BY EMAIL
// =========================================

export async function getUserByEmail(email) {
  const result = await pool.query(
    `
      SELECT
        id,
        full_name,
        email,
        password_hash,
        role,
        account_status
      FROM public.users
      WHERE LOWER(email) = LOWER($1)
      LIMIT 1
    `,
    [email.trim()],
  );

  return result.rows[0] || null;
}

// =========================================
// CACHED USER PROFILE
// =========================================

async function getCachedUserProfileData(userId) {
  "use cache";

  // Cache user profile for one hour.
  cacheLife("hours");

  // Cache invalidation tags.
  cacheTag("users", `user:${userId}`);

  const result = await pool.query(
    `
      SELECT
        id,
        full_name,
        email
      FROM public.users
      WHERE id = $1
        AND account_status = 'approved'
      LIMIT 1
    `,
    [userId],
  );

  const user = result.rows[0];

  if (!user) {
    return null;
  }

  return {
    id: user.id,
    name: user.full_name,
    email: user.email,
  };
}

// =========================================
// PUBLIC CACHED PROFILE FUNCTION
// =========================================

export function getCachedUserProfile(userId) {
  if (!userId) {
    return Promise.resolve(null);
  }

  return getCachedUserProfileData(String(userId));
}
