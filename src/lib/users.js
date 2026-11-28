import "server-only";

import { cacheLife, cacheTag, updateTag } from "next/cache";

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

  // Update the users cache for admin
  updateTag("admin-users");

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

  cacheLife("hours");

  cacheTag("users", `user:${userId}`);

  const result = await pool.query(
    `
      SELECT
        id,
        full_name,
        email,
        account_status
        FROM public.users
        WHERE id = $1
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
    account_status: user.account_status,
  };
}

// =========================================
// PUBLIC FUNCTION
// =========================================

export async function getCachedUserProfile(userId) {
  if (!userId) {
    return null;
  }

  return getCachedUserProfileData(String(userId));
}
