import "server-only";

import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";
import { isPostgresAuthEnabled, queryAuthPostgres } from "@/lib/auth-postgres";
import { getDatabase } from "@/lib/db";

type OtpRateLimitBucket = "email" | "ip" | "verify-email" | "verify-ip";
const OTP_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;
const OTP_EMAIL_RATE_LIMIT_MAX = 5;
const OTP_IP_RATE_LIMIT_MAX = 30;
const OTP_VERIFY_EMAIL_RATE_LIMIT_MAX = 10;
const OTP_VERIFY_IP_RATE_LIMIT_MAX = 60;

function buildOtpRateLimitKey(bucket: OtpRateLimitBucket, value: string) {
  const digest = createHash("sha256").update(value).digest("hex");
  return `otp:${bucket}:${digest}`;
}

export function getRequestIpFromHeaders(request: NextRequest) {
  return request.headers.get("x-real-ip")?.trim()
    || request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim()
    || "unknown-ip";
}

async function consumeOtpRateLimitBucket(bucket: OtpRateLimitBucket, value: string, limit: number) {
  const now = Date.now();
  const expiresAt = now + OTP_RATE_LIMIT_WINDOW_MS;
  const key = buildOtpRateLimitKey(bucket, value);
  let count: number;
  let storedExpiresAt: number;

  if (isPostgresAuthEnabled()) {
    const result = await queryAuthPostgres<{ count: number; expires_at: string }>(
      `INSERT INTO auth_rate_limits (key, count, expires_at) VALUES ($1, 1, $2)
       ON CONFLICT (key) DO UPDATE SET
         count = CASE WHEN auth_rate_limits.expires_at <= $3 THEN 1 ELSE auth_rate_limits.count + 1 END,
         expires_at = CASE WHEN auth_rate_limits.expires_at <= $3 THEN $2 ELSE auth_rate_limits.expires_at END
       RETURNING count, expires_at::text AS expires_at`,
      [key, expiresAt, now],
    );
    count = Number(result.rows[0]?.count ?? 1);
    storedExpiresAt = Number(result.rows[0]?.expires_at ?? expiresAt);
  } else {
    const result = getDatabase().prepare(
      `INSERT INTO auth_rate_limits (key, count, expires_at) VALUES (?, 1, ?)
       ON CONFLICT (key) DO UPDATE SET
         count = CASE WHEN auth_rate_limits.expires_at <= ? THEN 1 ELSE auth_rate_limits.count + 1 END,
         expires_at = CASE WHEN auth_rate_limits.expires_at <= ? THEN excluded.expires_at ELSE auth_rate_limits.expires_at END
       RETURNING count, expires_at`,
    ).get(key, expiresAt, now, now) as { count: number; expires_at: number };
    count = result.count;
    storedExpiresAt = result.expires_at;
  }

  return {
    allowed: count <= limit,
    retryAfterSeconds: Math.max(1, Math.ceil((storedExpiresAt - now) / 1000)),
  };
}

export async function consumeOtpSendRateLimit({ email, request }: { email: string; request: NextRequest }) {
  const emailRateLimit = await consumeOtpRateLimitBucket("email", email.trim().toLowerCase() || "unknown-email", OTP_EMAIL_RATE_LIMIT_MAX);
  if (!emailRateLimit.allowed) return emailRateLimit;
  return consumeOtpRateLimitBucket("ip", getRequestIpFromHeaders(request).toLowerCase(), OTP_IP_RATE_LIMIT_MAX);
}

export async function consumeOtpVerifyRateLimit({ email, request }: { email: string; request: NextRequest }) {
  const emailRateLimit = await consumeOtpRateLimitBucket("verify-email", email.trim().toLowerCase() || "unknown-email", OTP_VERIFY_EMAIL_RATE_LIMIT_MAX);
  if (!emailRateLimit.allowed) return emailRateLimit;
  return consumeOtpRateLimitBucket("verify-ip", getRequestIpFromHeaders(request).toLowerCase(), OTP_VERIFY_IP_RATE_LIMIT_MAX);
}
