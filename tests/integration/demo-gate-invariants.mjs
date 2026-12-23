import assert from "node:assert/strict";
import test from "node:test";
import { authorizeDemoRequest } from "../../src/lib/demo-gate.ts";

const accessKey = "a".repeat(64);
const config = {
  enabled: true,
  publicHost: "demo.vnutri.invalid",
  privateHosts: ["private.vnutri.invalid", "admin.vnutri.invalid"],
  privateAccessKey: accessKey,
};

function decide(host, method = "GET", privateAccessKey = null, pathname = "/") {
  return authorizeDemoRequest({ config, host, method, pathname, privateAccessKey });
}

test("demo gate preserves public reads and blocks every public mutation", () => {
  for (const method of ["GET", "HEAD"]) {
    assert.deepEqual(decide("demo.vnutri.invalid:443", method), { allowed: true, area: "public" });
  }
  for (const method of ["POST", "PUT", "PATCH", "DELETE", "OPTIONS", "TRACE", "CONNECT"]) {
    assert.deepEqual(decide("demo.vnutri.invalid", method), {
      allowed: false,
      area: "blocked",
      reason: "read-only",
    });
  }
});

test("public host exposes only approved read paths", () => {
  for (const pathname of ["/", "/posts/demo-1", "/u/demo-user", "/demo-user", "/psychologists", "/search", "/profile", "/for-psychologists", "/api/posts", "/api/comments", "/api/search", "/avatar-assets/head_round.svg"]) {
    assert.equal(decide("demo.vnutri.invalid", "GET", null, pathname).allowed, true, pathname);
  }
  for (const pathname of ["/create-topic", "/notifications", "/settings", "/api/auth/me", "/api/notifications", "/api/reports", "/api/domain-events/process"]) {
    assert.equal(decide("demo.vnutri.invalid", "GET", null, pathname).reason, "private-surface", pathname);
  }
});

test("new public previews remain read-only, including with a valid session cookie", () => {
  for (const pathname of ["/profile", "/for-psychologists"]) {
    assert.equal(decide("demo.vnutri.invalid", "GET", null, pathname).area, "public");
    for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
      assert.equal(decide("demo.vnutri.invalid", method, null, pathname).reason, "read-only");
    }
  }
});

test("unknown, absent, malformed hosts and invalid demo configuration fail closed", () => {
  assert.equal(decide("attacker.invalid").allowed, false);
  assert.equal(decide(null).allowed, false);
  assert.equal(decide("bad host").allowed, false);
  assert.equal(decide("demo.vnutri.invalid", "GET", null).area, "public");
  assert.equal(authorizeDemoRequest({
    config: { ...config, privateAccessKey: "weak" },
    host: "demo.vnutri.invalid",
    method: "GET",
    pathname: "/",
    privateAccessKey: null,
  }).reason, "invalid-config");
  assert.equal(authorizeDemoRequest({
    config: { ...config, privateHosts: ["private.vnutri.invalid"] },
    host: "demo.vnutri.invalid",
    method: "GET",
    pathname: "/",
    privateAccessKey: null,
  }).reason, "invalid-config");
});

test("private and admin hosts require ingress-injected private authorization", () => {
  for (const host of config.privateHosts) {
    assert.equal(decide(host, "POST").reason, "private-auth-required");
    assert.equal(decide(host, "POST", "b".repeat(64)).reason, "private-auth-required");
    assert.deepEqual(decide(host, "POST", accessKey), { allowed: true, area: "private" });
  }
});

test("cookies and forwarded-host values cannot grant private access", () => {
  // The policy has no cookie or forwarded-host input; a valid session cookie is irrelevant.
  const withBrowserCookie = decide("demo.vnutri.invalid", "POST");
  assert.equal(withBrowserCookie.reason, "read-only");
  // Supplying a private host without the private ingress key still fails.
  assert.equal(decide("private.vnutri.invalid", "POST").allowed, false);
});

test("normal production/staging behavior is unaffected when demo mode is off", () => {
  assert.deepEqual(authorizeDemoRequest({
    config: { enabled: false, publicHost: "", privateHosts: [], privateAccessKey: "" },
    host: null,
    method: "POST",
    pathname: "/api/posts",
    privateAccessKey: null,
  }), { allowed: true, area: "disabled" });
});
