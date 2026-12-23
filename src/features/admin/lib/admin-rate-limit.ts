import "server-only";

import { createHash } from "node:crypto";
import { isPostgresAuthEnabled, queryAuthPostgres } from "@/lib/auth-postgres";
import { getDatabase } from "@/lib/db";

type RateLimitBucket = "admin-sign-in" | "admin-access" | "admin-gate";

function toNumber(value: string | undefined, fallback: number) {
  const parsed = Number(value);

  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function buildRateLimitStorageKey(bucket: RateLimitBucket, key: string) {
  return `${bucket}:${key}`;
}

function getWindowMs() {
  return toNumber(process.env.ADMIN_RATE_LIMIT_WINDOW_MS, 60_000);
}

function getBucketLimit(bucket: RateLimitBucket) {
  if (bucket === "admin-sign-in" || bucket === "admin-gate") {
    return toNumber(process.env.ADMIN_SIGN_IN_RATE_LIMIT_MAX, 10);
  }

  return toNumber(process.env.ADMIN_ACCESS_RATE_LIMIT_MAX, 30);
}

export async function consumeAdminRateLimit(bucket: RateLimitBucket, key: string) {
  const now = Date.now();
  const storageKey = createHash("sha256").update(buildRateLimitStorageKey(bucket, key)).digest("hex");
  const windowMs = getWindowMs();
  const limit = getBucketLimit(bucket);
  const nextExpiry = now + windowMs;
  let count: number;
  let expiresAt: number;
  if (isPostgresAuthEnabled()) {
    const result = await queryAuthPostgres<{ count: number; expires_at: string }>(
      `INSERT INTO auth_rate_limits (key, count, expires_at) VALUES ($1, 1, $2)
       ON CONFLICT (key) DO UPDATE SET
         count = CASE WHEN auth_rate_limits.expires_at <= $3 THEN 1 ELSE auth_rate_limits.count + 1 END,
         expires_at = CASE WHEN auth_rate_limits.expires_at <= $3 THEN $2 ELSE auth_rate_limits.expires_at END
       RETURNING count, expires_at::text AS expires_at`,
      [`admin:${storageKey}`, nextExpiry, now],
    );
    count = Number(result.rows[0]?.count ?? 1);
    expiresAt = Number(result.rows[0]?.expires_at ?? nextExpiry);
  } else {
    const result = getDatabase().prepare(
      `INSERT INTO auth_rate_limits (key, count, expires_at) VALUES (?, 1, ?)
       ON CONFLICT (key) DO UPDATE SET
         count = CASE WHEN auth_rate_limits.expires_at <= ? THEN 1 ELSE auth_rate_limits.count + 1 END,
         expires_at = CASE WHEN auth_rate_limits.expires_at <= ? THEN excluded.expires_at ELSE auth_rate_limits.expires_at END
       RETURNING count, expires_at`,
    ).get(`admin:${storageKey}`, nextExpiry, now, now) as { count: number; expires_at: number };
    count = result.count;
    expiresAt = result.expires_at;
  }
  return {
    allowed: count <= limit,
    retryAfterSeconds: Math.max(1, Math.ceil((expiresAt - now) / 1000)),
  };
}

export function buildAdminRateLimitKey({
  ip,
  email,
}: {
  ip?: string | null;
  email?: string | null;
}) {
  const normalizedIp = ip?.trim().toLowerCase() || "unknown-ip";
  const normalizedEmail = email?.trim().toLowerCase() || "unknown-email";

  return `${normalizedIp}:${normalizedEmail}`;
}
