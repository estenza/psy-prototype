import "server-only";

import type { NextRequest } from "next/server";

type OtpRateLimitBucket = "email" | "ip";

type OtpRateLimitState = {
  count: number;
  expiresAt: number;
};

const otpRateLimitState = new Map<string, OtpRateLimitState>();

const OTP_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;
const OTP_EMAIL_RATE_LIMIT_MAX = 5;
const OTP_IP_RATE_LIMIT_MAX = 30;

function buildOtpRateLimitKey(bucket: OtpRateLimitBucket, value: string) {
  return `otp:${bucket}:${value}`;
}

function cleanupExpiredOtpRateLimitEntries(now: number) {
  for (const [key, value] of otpRateLimitState.entries()) {
    if (value.expiresAt <= now) {
      otpRateLimitState.delete(key);
    }
  }
}

function consumeOtpRateLimitBucket(bucket: OtpRateLimitBucket, value: string, limit: number) {
  const now = Date.now();

  if (otpRateLimitState.size > 2_000) {
    cleanupExpiredOtpRateLimitEntries(now);
  }

  const key = buildOtpRateLimitKey(bucket, value);
  const existingState = otpRateLimitState.get(key);

  if (!existingState || existingState.expiresAt <= now) {
    otpRateLimitState.set(key, {
      count: 1,
      expiresAt: now + OTP_RATE_LIMIT_WINDOW_MS,
    });

    return {
      allowed: true,
      retryAfterSeconds: Math.ceil(OTP_RATE_LIMIT_WINDOW_MS / 1000),
    };
  }

  existingState.count += 1;
  otpRateLimitState.set(key, existingState);

  return {
    allowed: existingState.count <= limit,
    retryAfterSeconds: Math.max(1, Math.ceil((existingState.expiresAt - now) / 1000)),
  };
}

export function getRequestIpFromHeaders(request: NextRequest) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || request.headers.get("x-real-ip")?.trim()
    || "unknown-ip";
}

export function consumeOtpSendRateLimit({
  email,
  request,
}: {
  email: string;
  request: NextRequest;
}) {
  const normalizedEmail = email.trim().toLowerCase() || "unknown-email";
  const requestIp = getRequestIpFromHeaders(request).toLowerCase();
  const emailRateLimit = consumeOtpRateLimitBucket(
    "email",
    normalizedEmail,
    OTP_EMAIL_RATE_LIMIT_MAX,
  );

  if (!emailRateLimit.allowed) {
    return emailRateLimit;
  }

  return consumeOtpRateLimitBucket("ip", requestIp, OTP_IP_RATE_LIMIT_MAX);
}
