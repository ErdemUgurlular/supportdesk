// =========================================
// SERVER-SIDE XSS PROTECTION UTILITIES
// These functions can be used in Server Components (no DOM dependency)
// =========================================

/**
 * Escape HTML special characters to prevent XSS in Server Components.
 * Replaces characters that have special meaning in HTML.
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
 * Sanitize user-provided text for safe display in Server Components.
 * Escapes all HTML special characters.
 */
export function sanitizeText(text) {
  return escapeHtml(text);
}

/**
 * Sanitize email address for safe display.
 */
export function sanitizeEmail(email) {
  if (!email || typeof email !== "string") {
    return "";
  }

  return escapeHtml(email.trim().toLowerCase());
}

/**
 * Sanitize ticket title for safe display.
 */
export function sanitizeTicketTitle(title) {
  return escapeHtml(title);
}

/**
 * Sanitize ticket description for safe display.
 */
export function sanitizeTicketDescription(description) {
  return escapeHtml(description);
}

/**
 * Sanitize user name for safe display.
 */
export function sanitizeUserName(name) {
  return escapeHtml(name);
}

/**
 * Detect XSS attempts in user input (server-side).
 * Returns a human-readable error message if XSS is detected, or null if safe.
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
