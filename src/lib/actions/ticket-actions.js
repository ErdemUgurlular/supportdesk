"use server";

import { canCreateTicket } from "@/lib/authorization";
import { redirect } from "next/navigation";

import pool from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { detectXSS } from "@/lib/security.server";

import { TICKET_PRIORITIES as PRIORITIES } from "@/lib/domain";

export async function createTicketAction(prevState, formData) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  // Only approved users can create tickets.
  if (!canCreateTicket(user)) {
    return {
      message: "Only approved users with the user role can create tickets.",
      type: "error",
    };
  }

  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();

  const priority = String(formData.get("priority") ?? "")
    .trim()
    .toLowerCase();

  // XSS detection - throw error to stop form submission completely
  const titleXSS = detectXSS(title);
  if (titleXSS) {
    throw new Error(titleXSS);
  }

  const descriptionXSS = detectXSS(description);
  if (descriptionXSS) {
    throw new Error(descriptionXSS);
  }

  if (!title || !description || !priority) {
    return {
      message: "Please complete all required fields.",
      type: "error",
    };
  }

  if (title.length > 150 || description.length > 5000) {
    return {
      message: "The submitted content exceeds the allowed length.",
      type: "error",
    };
  }

  if (!PRIORITIES.includes(priority)) {
    return {
      message: "Invalid ticket priority.",
      type: "error",
    };
  }

  try {
    await pool.query(
      `INSERT INTO tickets (
        title,
        description,
        priority,
        status,
        user_id
      )
      VALUES ($1, $2, $3, $4, $5)`,
      [title, description, priority, "open", user.id],
    );

    // Redirect after successful creation.
    redirect("/tickets?flash=success&message=Ticket%20created%20successfully.");
  } catch (error) {
    // Next.js redirects throw internally. Never swallow them.
    if (error?.digest?.startsWith("NEXT_REDIRECT")) {
      throw error;
    }

    console.error("Ticket creation error:", error);

    return {
      message: "Something went wrong while creating your ticket.",
      type: "error",
    };
  }
}
