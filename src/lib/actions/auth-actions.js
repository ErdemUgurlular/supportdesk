"use server";
import { redirect } from "next/navigation";

import { hashPassword, verifyPassword } from "@/lib/password";
import { createSession, deleteSession } from "@/lib/auth";
import { isApprovedAccountStatus } from "@/lib/authorization";
import { createPendingUser, getUserByEmail, emailExists } from "@/lib/users";
import { checkAuthRateLimit, getRateLimitMessage } from "@/lib/rate-limit";

// =========================================
// SIGN UP
// =========================================

export async function signUp(previousState, formData) {
  const fullName = String(formData.get("name") ?? "").trim();

  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();

  const password = String(formData.get("password") ?? "");

  // =========================================
  // VALIDATION
  // =========================================

  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  if (
    !fullName ||
    fullName.length > 100 ||
    !email ||
    email.length > 254 ||
    !validEmail ||
    password.length < 8 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    return {
      message:
        "Please enter valid registration information. Your password must be at least 8 characters.",
      type: "error",
      user: null,
    };
  }

  try {
    // =========================================
    // REGISTRATION RATE LIMIT
    // =========================================

    const rateLimit = await checkAuthRateLimit("signUp", email);

    if (!rateLimit.allowed) {
      return {
        message: getRateLimitMessage(rateLimit.retryAfter),
        type: "error",
        user: null,
      };
    }
    // =========================================
    // DATABASE CHECK
    // =========================================

    const exists = await emailExists(email);

    if (exists) {
      return {
        message: "An account with this email address already exists.",
        type: "error",
        user: null,
      };
    }

    // =========================================
    // PASSWORD HASHING
    // =========================================

    const passwordHash = await hashPassword(password);

    // =========================================
    // CREATE PENDING USER
    // =========================================

    await createPendingUser({
      fullName,
      email,
      passwordHash,
    });

    return {
      message:
        "Your registration was successful! Your account is now awaiting administrator approval.",
      type: "success",
      user: null,
    };
  } catch (error) {
    // Handle simultaneous registration attempts.
    // PostgreSQL unique index is the final authority.
    if (error.code === "23505") {
      return {
        message: "An account with this email address already exists.",
        type: "error",
        user: null,
      };
    }

    console.error("Sign-up error:", error);

    return {
      message:
        "Something went wrong while creating your account. Please try again.",
      type: "error",
      user: null,
    };
  }
}

// =========================================
// SIGN IN
// =========================================

export async function signIn(prevState, formData) {
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();

  const password = String(formData.get("password") ?? "");

  // =========================================
  // VALIDATE INPUT
  // =========================================

  if (!email || !password) {
    return {
      message: "Please enter your email and password.",
      type: "error",
    };
  }

  if (
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    return {
      message: "Invalid email or password.",
      type: "error",
    };
  }

  // =========================================
  // SIGN-IN RATE LIMIT
  // =========================================

  try {
    const rateLimit = await checkAuthRateLimit("signIn", email);

    if (!rateLimit.allowed) {
      return {
        message: getRateLimitMessage(rateLimit.retryAfter),
        type: "error",
      };
    }
  } catch (error) {
    console.error("Sign-in rate limit error:", error);

    return {
      message: "Unable to sign in right now. Please try again later.",
      type: "error",
    };
  }

  // =========================================
  // RETRIEVE ACCOUNT
  // =========================================

  const user = await getUserByEmail(email);

  if (!user) {
    return {
      message: "Invalid email or password.",
      type: "error",
    };
  }

  // =========================================
  // VERIFY PASSWORD
  // =========================================

  const passwordMatches = await verifyPassword(password, user.password_hash);

  if (!passwordMatches) {
    return {
      message: "Invalid email or password.",
      type: "error",
    };
  }

  // =========================================
  // CHECK ACCOUNT APPROVAL
  // =========================================

  if (!isApprovedAccountStatus(user.account_status)) {
    return {
      message: "Your account is awaiting administrator approval.",
      type: "error",
    };
  }

  // =========================================
  // CREATE SESSION
  // =========================================

  await createSession(user.id);

  // =========================================
  // REDIRECT
  // =========================================

  redirect("/dashboard?flash=success&message=Signed%20in%20successfully.");
}

// =========================================
// SIGN OUT
// =========================================

export async function signOut() {
  await deleteSession();

  redirect("/login?flash=success&message=Signed%20out%20successfully.");
}
