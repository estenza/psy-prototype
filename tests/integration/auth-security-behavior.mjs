import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { encodeYandexDirectAuthState, decodeYandexDirectAuthState } from "../../src/features/auth/lib/yandex-direct-auth.ts";
import { normalizeApplicantDocumentReviewFields } from "../../src/features/auth/lib/specialist-document-security.ts";
import { shouldActivateSpecialistAccount } from "../../src/features/specialists/lib/specialist-application-access.ts";
import { isSmtpAuthenticationTransportSecure } from "../../src/features/auth/lib/smtp-transport-policy.ts";
import { consumeOtpCodeSqlite, recordOtpFailureSqlite } from "../../src/features/auth/lib/otp-store.ts";
import { isUserAllowedToSignIn } from "../../src/features/auth/lib/sign-in-policy.ts";
import { isYandexOAuthEnabled } from "../../src/features/auth/lib/yandex-enable-policy.ts";
import { isDomainEventsWorkerAuthorized } from "../../src/features/notifications/lib/domain-events-auth.ts";
import { isAdminAccessKeyValid } from "../../src/features/admin/lib/admin-access-key-policy.ts";

test("Yandex callback state carries a one-use browser nonce and rejects malformed state", () => {
  const state = { isPublishingFlow: false, nextHref: "/profile", nonce: "browser-random-value" };
  assert.deepEqual(decodeYandexDirectAuthState(encodeYandexDirectAuthState(state)), state);
  assert.equal(decodeYandexDirectAuthState("vnutri-direct:%7B%7D")?.nonce, "");
  assert.equal(decodeYandexDirectAuthState("attacker-state"), null);
});

test("Yandex OAuth is off in production unless explicitly enabled", () => {
  assert.equal(isYandexOAuthEnabled({ appEnv: "production", nodeEnv: "production", explicitlyEnabled: undefined }), false);
  assert.equal(isYandexOAuthEnabled({ appEnv: "production", nodeEnv: "production", explicitlyEnabled: "true" }), true);
  assert.equal(isYandexOAuthEnabled({ appEnv: "development", nodeEnv: "development", explicitlyEnabled: undefined }), true);
});

test("notification worker requires the configured secret in production", () => {
  assert.equal(isDomainEventsWorkerAuthorized({ appEnv: "production", nodeEnv: "production", secret: "s3cret", authorization: "", headerSecret: "s3cret" }), true);
  assert.equal(isDomainEventsWorkerAuthorized({ appEnv: "production", nodeEnv: "production", secret: "s3cret", authorization: "", headerSecret: "wrong" }), false);
  assert.equal(isDomainEventsWorkerAuthorized({ appEnv: "production", nodeEnv: "production", secret: "", authorization: "", headerSecret: "" }), false);
});

test("administrative access requires a configured key in production and exact proof", () => {
  assert.equal(isAdminAccessKeyValid({ configuredKey: null, providedKey: null, production: true }), false);
  assert.equal(isAdminAccessKeyValid({ configuredKey: "correct", providedKey: "wrong", production: true }), false);
  assert.equal(isAdminAccessKeyValid({ configuredKey: "correct", providedKey: " correct ", production: true }), true);
  assert.equal(isAdminAccessKeyValid({ configuredKey: null, providedKey: null, production: false }), true);
});

test("OTP and Yandex sign-in share banned-user and specialist-verification rules", () => {
  assert.equal(isUserAllowedToSignIn({ isBanned: true, role: "user", specialistStatus: "none" }), false);
  assert.equal(isUserAllowedToSignIn({ isBanned: false, role: "specialist", specialistStatus: "pending" }), false);
  assert.equal(isUserAllowedToSignIn({ isBanned: false, role: "specialist", specialistStatus: "verified" }), true);
  assert.equal(isUserAllowedToSignIn({ isBanned: false, role: "user", specialistStatus: "none" }), true);
});

test("applicant-supplied document moderation fields are replaced with pending review", () => {
  const savedFields = normalizeApplicantDocumentReviewFields();
  assert.deepEqual(savedFields, { status: "pending_review" });
});

test("specialist account activates only after application approval", () => {
  assert.equal(shouldActivateSpecialistAccount("pending_review"), false);
  assert.equal(shouldActivateSpecialistAccount("rejected"), false);
  assert.equal(shouldActivateSpecialistAccount("published"), true);
});

test("SMTP credentials are refused unless TLS or STARTTLS is available", () => {
  assert.equal(isSmtpAuthenticationTransportSecure({ secureConnection: false, capabilities: ["AUTH PLAIN"] }), false);
  assert.equal(isSmtpAuthenticationTransportSecure({ secureConnection: false, capabilities: ["STARTTLS"] }), true);
  assert.equal(isSmtpAuthenticationTransportSecure({ secureConnection: true, capabilities: [] }), true);
});

test("an OTP can be consumed once and failed attempts stop at the configured maximum", async () => {
  const database = new DatabaseSync(":memory:");
  database.exec(`CREATE TABLE auth_otp_codes (id TEXT PRIMARY KEY, email TEXT, purpose TEXT,
    code_hash TEXT, expires_at TEXT, used_at TEXT, attempts INTEGER, created_at TEXT)`);
  database.prepare("INSERT INTO auth_otp_codes VALUES (?, ?, ?, ?, ?, NULL, 0, ?)")
    .run("otp-1", "user@example.test", "sign-in", "hash", "2099-01-01T00:00:00.000Z", "2026-01-01T00:00:00.000Z");
  const args = { codeHash: "hash", email: "user@example.test", maxAttempts: 2, now: "2026-01-01T00:00:00.000Z", purpose: "sign-in" };
  const consumed = await Promise.all([
    Promise.resolve().then(() => consumeOtpCodeSqlite(database, args)),
    Promise.resolve().then(() => consumeOtpCodeSqlite(database, args)),
  ]);
  assert.equal(consumed.filter(Boolean).length, 1);
  assert.equal(recordOtpFailureSqlite(database, { id: "otp-1", maxAttempts: 2, now: args.now }), null);
  database.prepare("UPDATE auth_otp_codes SET used_at = NULL WHERE id = ?").run("otp-1");
  assert.equal(recordOtpFailureSqlite(database, { id: "otp-1", maxAttempts: 2, now: args.now }), 1);
  assert.equal(recordOtpFailureSqlite(database, { id: "otp-1", maxAttempts: 2, now: args.now }), 2);
  assert.equal(recordOtpFailureSqlite(database, { id: "otp-1", maxAttempts: 2, now: args.now }), null);
  database.close();
});
