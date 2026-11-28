"use server";
import { redirect } from "next/navigation";

import { hashPassword, verifyPassword } from "@/lib/password";
import { createSession, deleteSession } from "@/lib/auth";
import { isApprovedAccountStatus } from "@/lib/authorization";
import { createPendingUser, getUserByEmail, emailExists } from "@/lib/users";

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
    // BLOOM FILTER + DATABASE CHECK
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

  // 1. Validate input.
  if (!email || !password) {
    return {
      message: "Please enter your email and password.",
      type: "error",
    };
  }

  // 2. Retrieve account.
  const user = await getUserByEmail(email);

  if (!user) {
    return {
      message: "Invalid email or password.",
      type: "error",
    };
  }

  // 3. Verify password.
  const passwordMatches = await verifyPassword(password, user.password_hash);

  if (!passwordMatches) {
    return {
      message: "Invalid email or password.",
      type: "error",
    };
  }

  // 4. Check account approval.
  if (!isApprovedAccountStatus(user.account_status)) {
    return {
      message: "Your account is awaiting administrator approval.",
      type: "error",
    };
  }

  // 5. Create server-side session.
  await createSession(user.id);

  // 6. Redirect after successful login.
  redirect("/dashboard");
}

// =========================================
// SIGN OUT
// =========================================

export async function signOut() {
  await deleteSession();

  redirect("/login");

  return {
    success: true,
  };
}
