import assert from "node:assert/strict";
import http from "node:http";
import pg from "pg";

const { Client } = pg;
const baseUrl = process.env.DEMO_TEST_BASE_URL ?? "http://127.0.0.1:3210";
const privateKey = process.env.DEMO_PRIVATE_ACCESS_KEY ?? "";
const accountEmail = process.env.DEMO_TEST_EMAIL ?? "demo.user1@vnutri.invalid";
const accountPassword = process.env.DEMO_TEST_PASSWORD ?? "";
if (privateKey.length < 32 || accountPassword.length < 16) {
  throw new Error("Set temporary demo gate key and seeded account password in the test environment.");
}

function request({ host, path, method = "GET", headers = {}, body, includeHost = true }) {
  const url = new URL(path, baseUrl);
  const resolvedHeaders = {
    ...(host ? { Host: host } : {}),
    ...headers,
    ...(body ? { "content-length": Buffer.byteLength(body) } : {}),
  };
  return new Promise((resolve, reject) => {
    const req = http.request(url, {
      method,
      setHost: includeHost,
      headers: resolvedHeaders,
    }, (res) => {
      const chunks = [];
      res.on("data", (chunk) => chunks.push(chunk));
      res.on("end", () => resolve({
        status: res.statusCode ?? 0,
        headers: res.headers,
        body: Buffer.concat(chunks).toString("utf8"),
      }));
    });
    req.on("error", reject);
    if (body) req.write(body);
    req.end();
  });
}

async function counts() {
  const client = new Client({ connectionString: process.env.AUTH_DATABASE_URL, ssl: false });
  await client.connect();
  try {
    const result = await client.query(`SELECT
      (SELECT count(*) FROM posts)::int AS posts,
      (SELECT count(*) FROM post_comments)::int AS comments,
      (SELECT count(*) FROM post_reactions)::int AS reactions`);
    return result.rows[0];
  } finally {
    await client.end();
  }
}

const publicHost = process.env.DEMO_PUBLIC_HOST ?? "demo.localhost";
const privateHost = process.env.DEMO_PRIVATE_HOST ?? "private-demo.localhost";
const adminHost = process.env.ADMIN_APP_HOST ?? "private-admin-demo.localhost";
const before = await counts();

const read = await request({ host: publicHost, path: "/" });
assert.equal(read.status, 200, "public read should render synthetic feed");
assert.match(read.headers["x-robots-tag"] ?? "", /noindex/);
assert.match(read.headers["cache-control"] ?? "", /no-store/);
for (const path of ["/create-topic", "/notifications", "/settings", "/api/auth/me", "/api/notifications"]) {
  assert.equal((await request({ host: publicHost, path })).status, 403, `private read surface ${path} must be blocked`);
}
for (const path of ["/api/posts", "/api/posts/demo-post-001", "/api/comments?pageId=post%3Ademo-post-001", "/api/search", "/api/health"]) {
  assert.ok([200, 401].includes((await request({ host: publicHost, path })).status), `public read API ${path} must be reachable`);
}
assert.equal((await request({ host: publicHost, path: "/avatar-assets/head_round.svg" })).status, 200);
assert.equal((await request({ host: publicHost, path: "/u/alina-sokolova-demospec" })).status, 200,
  "synthetic specialist profiles must be publicly readable");
assert.equal((await request({ host: publicHost, path: "/profile" })).status, 200,
  "synthetic community profile preview must be public");
assert.equal((await request({ host: publicHost, path: "/for-psychologists" })).status, 200,
  "synthetic specialist cabinet preview must be public");
assert.equal((await request({ host: publicHost, path: "/for-psychologists?flow=application" })).status, 200,
  "public specialist route must remain a synthetic read-only cabinet");

for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
  assert.equal((await request({
    host: publicHost,
    path: "/api/posts",
    method,
    headers: { "content-type": "application/json" },
    body: "{}",
  })).status, 403, `public ${method} must be blocked before API authorization`);
}
for (const path of ["/profile", "/for-psychologists", "/api/specialist-applications"]) {
  assert.equal((await request({
    host: publicHost,
    path,
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{}",
  })).status, 403, `public POST ${path} must be blocked before route logic`);
}
assert.equal((await request({
  host: publicHost,
  path: "/",
  method: "POST",
  headers: { "next-action": "demo-server-action-probe", "content-type": "text/plain" },
  body: "[]",
})).status, 403, "Server Actions are blocked on the public host");
assert.equal((await request({ host: "unknown.localhost", path: "/" })).status, 403);
assert.equal((await request({ host: "unknown.localhost", path: "/api/posts", method: "POST", body: "{}" })).status, 403);
assert.ok([400, 403].includes((await request({ host: null, includeHost: false, path: "/" })).status),
  "missing Host must be rejected by the HTTP parser or demo gate");
assert.equal((await request({
  host: publicHost,
  path: "/api/posts",
  method: "POST",
  headers: { "x-forwarded-host": privateHost, "content-type": "application/json" },
  body: "{}",
})).status, 403);
assert.equal((await request({ host: privateHost, path: "/api/posts", method: "POST", body: "{}" })).status, 403);
assert.equal((await request({
  host: privateHost,
  path: "/api/posts",
  method: "POST",
  headers: { "x-demo-private-access": privateKey, "content-type": "application/json" },
  body: "{}",
})).status, 401, "private host passes gate but still requires session authorization");
assert.match((await request({
  host: adminHost,
  path: "/admin/users",
  headers: { "x-demo-private-access": privateKey },
})).headers.location ?? "", /sign-in/, "admin UI requires authenticated session");

const login = await request({
  host: privateHost,
  path: "/api/auth/sign-in",
  method: "POST",
  headers: { "x-demo-private-access": privateKey, "content-type": "application/json" },
  body: JSON.stringify({ email: accountEmail, password: accountPassword }),
});
assert.equal(login.status, 200, "synthetic private demo account should sign in");
const setCookie = login.headers["set-cookie"]?.find((cookie) => cookie.startsWith("psy_auth_session="));
assert.ok(setCookie, "private sign-in should set a session cookie");
const sessionCookie = setCookie.split(";", 1)[0];
const publicProfileWithSession = await request({
  host: publicHost,
  path: "/profile",
  headers: { cookie: sessionCookie },
});
assert.equal(publicProfileWithSession.status, 200);
assert.match(publicProfileWithSession.body, /Ника/, "public profile remains the synthetic profile despite a valid private session");
assert.doesNotMatch(publicProfileWithSession.body, /demo\.user1@vnutri\.invalid/);
const publicSpecialistWithSession = await request({
  host: publicHost,
  path: "/for-psychologists",
  headers: { cookie: sessionCookie },
});
assert.equal(publicSpecialistWithSession.status, 200);
assert.match(publicSpecialistWithSession.body, /Алина Соколова/, "specialist cabinet uses seeded synthetic specialist data");
assert.equal((await request({
  host: publicHost,
  path: "/api/posts",
  method: "POST",
  headers: { cookie: sessionCookie, "x-forwarded-host": privateHost, "content-type": "application/json" },
  body: "{}",
})).status, 403, "public mutations stay blocked for an authenticated account");

assert.deepEqual(await counts(), before, "blocked writes must not change domain tables");
console.log("PASS demo production HTTP gate: public/private/unknown/absent hosts, authenticated mutation, DB counts");
