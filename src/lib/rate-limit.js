import "server-only";

import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { headers } from "next/headers";

import pool from "@/lib/db";

// =========================================
// RATE LIMIT CONFIGURATION
// =========================================

export const AUTH_RATE_LIMITS = Object.freeze({
  signIn: {
    email: {
      limit: 5,
      windowSeconds: 15 * 60,
    },
    ip: {
      limit: 30,
      windowSeconds: 15 * 60,
    },
  },

  signUp: {
    email: {
      limit: 3,
      windowSeconds: 60 * 60,
    },
    ip: {
      limit: 10,
      windowSeconds: 60 * 60,
    },
  },
});

// =========================================
// HASH RATE LIMIT IDENTIFIER
// =========================================

function hashIdentifier(identifier) {
  const secret = process.env.RATE_LIMIT_SECRET;

  if (!secret) {
    throw new Error("RATE_LIMIT_SECRET is not configured.");
  }

  return createHmac("sha256", secret).update(identifier).digest("hex");
}

// =========================================
// GET TRUSTED CLIENT IP
// =========================================

async function getClientIp() {
  const headerName = process.env.TRUSTED_CLIENT_IP_HEADER;

  // IP limiting is disabled unless a trusted proxy
  // header has explicitly been configured.
  if (!headerName) {
    return null;
  }

  const requestHeaders = await headers();

  const value = requestHeaders.get(headerName)?.trim();

  // Only accept a single valid IP address.
  if (!value || !isIP(value)) {
    return null;
  }

  return value;
}

// =========================================
// CONSUME RATE LIMIT
// =========================================

export async function consumeRateLimit({ key, limit, windowSeconds }) {
  if (
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    !Number.isSafeInteger(windowSeconds) ||
    windowSeconds < 1
  ) {
    throw new Error("Invalid rate limit configuration.");
  }

  const keyHash = hashIdentifier(key);

  const result = await pool.query(
    `
      INSERT INTO public.auth_rate_limits AS r (
        key_hash,
        attempts,
        expires_at
      )
      VALUES (
        $1,
        1,
        CURRENT_TIMESTAMP
          + ($2::integer * INTERVAL '1 second')
      )

      ON CONFLICT (key_hash)
      DO UPDATE SET

        attempts = CASE
          WHEN r.expires_at <= CURRENT_TIMESTAMP
          THEN 1
          ELSE LEAST(r.attempts + 1::bigint, $3::bigint + 1)::integer
        END,

        expires_at = CASE
          WHEN r.expires_at <= CURRENT_TIMESTAMP
          THEN CURRENT_TIMESTAMP
            + ($2::integer * INTERVAL '1 second')
          ELSE r.expires_at
        END

      RETURNING
        attempts,
        expires_at,

        GREATEST(
          0,
          CEIL(
            EXTRACT(
              EPOCH FROM (
                expires_at - CURRENT_TIMESTAMP
              )
            )
          )
        )::integer AS retry_after
    `,
    [keyHash, windowSeconds, limit],
  );

  const row = result.rows[0];

  return {
    allowed: row.attempts <= limit,
    remaining: Math.max(0, limit - row.attempts),
    retryAfter: row.retry_after,
  };
}

// =========================================
// CHECK AUTHENTICATION RATE LIMIT
// =========================================

export async function checkAuthRateLimit(operation, email) {
  if (operation !== "signIn" && operation !== "signUp") {
    throw new Error("Invalid authentication operation.");
  }

  const config = AUTH_RATE_LIMITS[operation];

  const normalizedEmail = email.trim().toLowerCase();

  const ip = await getClientIp();

  // Check the IP first to prevent a blocked IP from
  // consuming additional account-specific attempts.
  if (ip) {
    const ipResult = await consumeRateLimit({
      key: `${operation}:ip:${ip}`,
      ...config.ip,
    });

    if (!ipResult.allowed) {
      return ipResult;
    }
  }

  return consumeRateLimit({
    key: `${operation}:email:${normalizedEmail}`,
    ...config.email,
  });
}

// =========================================
// FORMAT RATE LIMIT MESSAGE
// =========================================

export function getRateLimitMessage(retryAfter) {
  const minutes = Math.max(1, Math.ceil(retryAfter / 60));

  return `Too many attempts. Please try again in ${minutes} ${
    minutes === 1 ? "minute" : "minutes"
  }.`;
}
