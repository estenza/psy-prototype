import assert from "node:assert/strict";
import pg from "pg";

const { Client } = pg;
const url = process.env.AUTH_DATABASE_URL?.trim() ?? "";
const demoUrl = process.env.DEMO_DATABASE_URL?.trim() ?? "";
if (!url || url !== demoUrl) throw new Error("AUTH_DATABASE_URL must exactly match DEMO_DATABASE_URL.");
const parsed = new URL(url);
const localHosts = new Set(["localhost", "127.0.0.1", "::1"]);
const expected = {
  database: process.env.DEMO_DATABASE_NAME?.trim(),
  host: process.env.DEMO_DATABASE_HOST?.trim()?.toLowerCase(),
  serverAddress: process.env.DEMO_DATABASE_SERVER_ADDRESS?.trim(),
  user: process.env.DEMO_DATABASE_USER?.trim(),
};
if (!expected.database?.endsWith("_demo") || !expected.user?.startsWith("vnutri_demo")) {
  throw new Error("Demo database name/role allowlist is missing or unsafe.");
}
if (parsed.hostname.toLowerCase() !== expected.host || decodeURIComponent(parsed.username) !== expected.user) {
  throw new Error("Database URL does not match the demo host/role allowlist.");
}
if (!localHosts.has(parsed.hostname) && (!["true", "require"].includes(process.env.AUTH_DATABASE_SSL?.toLowerCase() ?? "")
  || process.env.AUTH_DATABASE_SSL_REJECT_UNAUTHORIZED === "false")) {
  throw new Error("Remote demo PostgreSQL requires verified TLS.");
}

const client = new Client({
  connectionString: url,
  ssl: localHosts.has(parsed.hostname) ? undefined : { rejectUnauthorized: true },
});
try {
  await client.connect();
  const { rows } = await client.query(`
    SELECT current_database() AS database_name,
      current_user AS username,
      inet_server_addr()::text AS server_address,
      r.rolsuper AS is_superuser,
      r.rolcreatedb AS can_create_database,
      r.rolcreaterole AS can_create_role,
      pg_get_userbyid(d.datdba) AS database_owner
    FROM pg_roles r CROSS JOIN pg_database d
    WHERE r.rolname = current_user AND d.datname = current_database()
  `);
  const row = rows[0];
  assert.ok(row, "Connected role/database identity was not returned.");
  assert.equal(row.database_name, expected.database);
  assert.equal(row.username, expected.user);
  assert.equal(row.server_address, expected.serverAddress);
  assert.equal(row.database_owner, expected.user);
  assert.equal(row.is_superuser, false);
  assert.equal(row.can_create_database, false);
  assert.equal(row.can_create_role, false);
  console.log(JSON.stringify({
    ok: true,
    database: row.database_name,
    role: row.username,
    serverAddress: row.server_address,
    superuser: row.is_superuser,
    createdb: row.can_create_database,
    createrole: row.can_create_role,
    owner: row.database_owner,
  }, null, 2));
} finally {
  await client.end();
}
