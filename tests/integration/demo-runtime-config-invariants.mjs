import assert from "node:assert/strict";
import test from "node:test";
import { assertDemoDatabaseConfig } from "../../src/lib/demo-runtime-config.ts";

const valid = {
  authDatabaseUrl: "postgresql://vnutri_demo_app:secret@127.0.0.1:5432/vnutri_demo",
  demoDatabaseUrl: "postgresql://vnutri_demo_app:secret@127.0.0.1:5432/vnutri_demo",
  expectedHost: "127.0.0.1",
  expectedName: "vnutri_demo",
  expectedServerAddress: "127.0.0.1",
  expectedUser: "vnutri_demo_app",
};

test("demo runtime accepts only an exact dedicated PostgreSQL identity", () => {
  assert.equal(assertDemoDatabaseConfig(valid), undefined);
});

test("demo runtime rejects SQLite, mismatched URLs, ordinary DB names, users and hosts", () => {
  const invalidCases = [
    { ...valid, authDatabaseUrl: "file:./data/auth.sqlite" },
    { ...valid, demoDatabaseUrl: "postgresql://stage:secret@db.example/vnutri_demo" },
    { ...valid, expectedName: "psy_production" },
    { ...valid, authDatabaseUrl: valid.authDatabaseUrl.replace("vnutri_demo", "psy_staging") },
    { ...valid, expectedUser: "postgres" },
    { ...valid, expectedHost: "db-prod.internal" },
  ];
  for (const candidate of invalidCases) assert.throws(() => assertDemoDatabaseConfig(candidate));
});

test("remote PostgreSQL cannot use disabled TLS", () => {
  const prior = process.env.AUTH_DATABASE_SSL;
  const priorRejectUnauthorized = process.env.AUTH_DATABASE_SSL_REJECT_UNAUTHORIZED;
  process.env.AUTH_DATABASE_SSL = "false";
  try {
    assert.throws(() => assertDemoDatabaseConfig({
      ...valid,
      authDatabaseUrl: "postgresql://vnutri_demo_app:secret@demo-db.internal:5432/vnutri_demo",
      demoDatabaseUrl: "postgresql://vnutri_demo_app:secret@demo-db.internal:5432/vnutri_demo",
      expectedHost: "demo-db.internal",
      expectedServerAddress: "10.20.0.10",
    }), /verified TLS/);
  } finally {
    if (prior === undefined) delete process.env.AUTH_DATABASE_SSL;
    else process.env.AUTH_DATABASE_SSL = prior;
    if (priorRejectUnauthorized === undefined) delete process.env.AUTH_DATABASE_SSL_REJECT_UNAUTHORIZED;
    else process.env.AUTH_DATABASE_SSL_REJECT_UNAUTHORIZED = priorRejectUnauthorized;
  }
});

test("remote PostgreSQL rejects untrusted certificates", () => {
  const priorSSL = process.env.AUTH_DATABASE_SSL;
  const priorRejectUnauthorized = process.env.AUTH_DATABASE_SSL_REJECT_UNAUTHORIZED;
  process.env.AUTH_DATABASE_SSL = "true";
  process.env.AUTH_DATABASE_SSL_REJECT_UNAUTHORIZED = "false";
  try {
    assert.throws(() => assertDemoDatabaseConfig({
      ...valid,
      authDatabaseUrl: "postgresql://vnutri_demo_app:secret@demo-db.internal:5432/vnutri_demo",
      demoDatabaseUrl: "postgresql://vnutri_demo_app:secret@demo-db.internal:5432/vnutri_demo",
      expectedHost: "demo-db.internal",
      expectedServerAddress: "10.20.0.10",
    }), /untrusted TLS/);
  } finally {
    if (priorSSL === undefined) delete process.env.AUTH_DATABASE_SSL;
    else process.env.AUTH_DATABASE_SSL = priorSSL;
    if (priorRejectUnauthorized === undefined) delete process.env.AUTH_DATABASE_SSL_REJECT_UNAUTHORIZED;
    else process.env.AUTH_DATABASE_SSL_REJECT_UNAUTHORIZED = priorRejectUnauthorized;
  }
});

test("demo mode cannot fall back to the historical SQLite database", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../../src/lib/db.ts", import.meta.url), "utf8");
  const demoGuard = source.indexOf('if (process.env.DEMO_MODE === "true")');
  const sqliteOpen = source.indexOf("new DatabaseSync(DATABASE_PATH)");
  assert.ok(demoGuard >= 0 && demoGuard < sqliteOpen);
  assert.match(source.slice(demoGuard, sqliteOpen), /refuses all SQLite storage/);
});
