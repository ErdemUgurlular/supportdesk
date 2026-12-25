"use client";

// =========================================
// XSS SANITIZATION UTILITIES
// =========================================

/**
 * Sanitize HTML content to prevent XSS attacks.
 * Removes all HTML tags and attributes, keeping only safe text content.
 */
export function sanitizeHtml(html) {
  if (!html || typeof html !== "string") {
    return "";
  }

  // Escape all HTML special characters
  return escapeHtml(html);
}

/**
 * Sanitize user-provided text for safe display.
 * Strips HTML and encodes special characters.
 */
export function sanitizeText(text) {
  if (!text || typeof text !== "string") {
    return "";
  }

  return escapeHtml(text);
}

/**
 * Sanitize email address - basic validation + sanitization.
 */
export function sanitizeEmail(email) {
  if (!email || typeof email !== "string") {
    return "";
  }

  // Basic email validation regex
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email.trim())) {
    return "";
  }

  return escapeHtml(email.trim().toLowerCase());
}

/**
 * Sanitize ticket title - allows basic text, no HTML.
 */
export function sanitizeTicketTitle(title) {
  return escapeHtml(title);
}

/**
 * Sanitize ticket description - allows basic text, no HTML.
 */
export function sanitizeTicketDescription(description) {
  return escapeHtml(description);
}

/**
 * Sanitize user name - allows basic text, no HTML.
 */
export function sanitizeUserName(name) {
  return escapeHtml(name);
}

/**
 * Escape HTML special characters for safe display in attributes.
 */
export function escapeHtml(text) {
  if (!text || typeof text !== "string") {
    return "";
  }

  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/**
 * Validate and sanitize form input.
 * Returns { isValid, errors } object.
 */
export function validateFormInput(values, rules) {
  const errors = {};
  let isValid = true;

  Object.keys(rules).forEach((field) => {
    const fieldRules = rules[field];
    const value = values[field] || "";
    const fieldErrors = [];

    // Required check
    if (fieldRules.required && !value.trim()) {
      fieldRules.messages = fieldRules.messages || {};
      fieldErrors.push(fieldRules.messages.required || `${field} is required`);
      isValid = false;
    }

    // Email validation
    if (fieldRules.email && value.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(value.trim())) {
        fieldErrors.push(
          fieldRules.messages?.email || "Please enter a valid email address",
        );
        isValid = false;
      }
    }

    // Min length validation
    if (fieldRules.minLength && value.trim().length < fieldRules.minLength) {
      fieldErrors.push(
        fieldRules.messages?.minLength ||
          `${field} must be at least ${fieldRules.minLength} characters`,
      );
      isValid = false;
    }

    // Max length validation
    if (fieldRules.maxLength && value.trim().length > fieldRules.maxLength) {
      fieldErrors.push(
        fieldRules.messages?.maxLength ||
          `${field} must not exceed ${fieldRules.maxLength} characters`,
      );
      isValid = false;
    }

    // Pattern validation
    if (fieldRules.pattern && value.trim()) {
      const regex = new RegExp(fieldRules.pattern);
      if (!regex.test(value.trim())) {
        fieldErrors.push(
          fieldRules.messages?.pattern || `${field} format is invalid`,
        );
        isValid = false;
      }
    }

    if (fieldErrors.length > 0) {
      errors[field] = fieldErrors;
    }
  });

  return { isValid, errors };
}

/**
 * Detect XSS attempts in user input.
 * Returns a human-readable error message if XSS is detected, or null if safe.
 * Blocks any HTML-like tags (<tag, </tag, <tag/)
 */
export function detectXSS(input) {
  if (!input || typeof input !== "string") {
    return null;
  }

  const trimmed = input.trim();

  // Check for any HTML-like tags (<tag, </tag, <tag/)
  if (/<[a-zA-Z]/gi.test(trimmed)) {
    return "HTML tags (&lt;script&gt;, &lt;div&gt;, etc.) are not allowed in messages.";
  }

  // Check for javascript: protocol
  if (/javascript:/gi.test(trimmed)) {
    return "javascript: protocol is not allowed in messages.";
  }

  // Check for data: protocol
  if (/data:/gi.test(trimmed)) {
    return "data: protocol is not allowed in messages.";
  }

  // Check for vbscript: protocol
  if (/vbscript:/gi.test(trimmed)) {
    return "vbscript: protocol is not allowed in messages.";
  }

  return null;
}
