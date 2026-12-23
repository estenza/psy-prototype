import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmod, mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import pg from "pg";
import test from "node:test";

const { Client } = pg;
const adminUrl = process.env.VNUTRI_TEST_PG_ADMIN_URL;
const root = process.cwd();

function runPsql(args, env = process.env) {
  const result = spawnSync("psql", ["-X", "-v", "ON_ERROR_STOP=1", ...args], { env, encoding: "utf8" });
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
  return result.stdout.trim();
}

test("PostgreSQL role setup preserves existing rows and separates migrator/runtime privileges", {
  skip: !adminUrl,
}, async () => {
  const suffix = `${process.pid}_${Date.now()}`.replaceAll("-", "_");
  const db = `vnutri_role_test_${suffix}`;
  const appRole = `vnutri_app_${suffix}`;
  const migratorRole = `vnutri_migrator_${suffix}`;
  const appPassword = `AppPass_${suffix}`;
  const migratorPassword = `MigratorPass_${suffix}`;
  const admin = new Client({ connectionString: adminUrl });
  await admin.connect();
  try {
    await admin.query(`CREATE ROLE "${appRole}" LOGIN PASSWORD '${appPassword}'`);
    await admin.query(`CREATE DATABASE "${db}" OWNER "${appRole}"`);
    const databaseUrl = new URL(adminUrl);
    databaseUrl.pathname = `/${db}`;
    const oldDatabase = new Client({ connectionString: databaseUrl.toString() });
    await oldDatabase.connect();
    try {
      await oldDatabase.query("CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT NOT NULL)");
      await oldDatabase.query("ALTER TABLE users OWNER TO \"" + appRole + "\"");
      await oldDatabase.query("INSERT INTO users VALUES (1, 'kept@example.test')");
    } finally {
      await oldDatabase.end();
    }

    const commonArgs = ["-d", adminUrl, "-v", `db_name=${db}`, "-v", `db_user=${appRole}`, "-v", `db_migrator=${migratorRole}`, "-v", `db_password=${appPassword}`, "-v", `db_migrator_password=${migratorPassword}`];
    runPsql([...commonArgs, "-f", join(root, "scripts/server/postgres-roles-database.sql")]);
    runPsql([...commonArgs, "-f", join(root, "scripts/server/postgres-database-owner.sql")]);
    const grantArgs = ["-d", databaseUrl.toString(), "-v", `db_user=${appRole}`, "-v", `db_migrator=${migratorRole}`];
    runPsql([...grantArgs, "-f", join(root, "scripts/server/postgres-roles-grants.sql")]);

    const ownerCheck = await admin.query("SELECT pg_get_userbyid(datdba) AS owner FROM pg_database WHERE datname = $1", [db]);
    assert.equal(ownerCheck.rows[0].owner, migratorRole);
    const appUrl = new URL(databaseUrl);
    appUrl.username = appRole;
    appUrl.password = appPassword;
    const app = new Client({ connectionString: appUrl.toString() });
    await app.connect();
    try {
      const retained = await app.query("SELECT email FROM users WHERE id = 1");
      assert.equal(retained.rows[0].email, "kept@example.test");
      await app.query("INSERT INTO users VALUES (2, 'new@example.test')");
      await assert.rejects(app.query("CREATE TABLE app_must_not_own (id integer)"));
    } finally {
      await app.end();
    }
    const migratorUrl = new URL(databaseUrl);
    migratorUrl.username = migratorRole;
    migratorUrl.password = migratorPassword;
    const migrator = new Client({ connectionString: migratorUrl.toString() });
    await migrator.connect();
    try {
      await migrator.query("CREATE TABLE migration_probe (id integer PRIMARY KEY)");
      const newObjectIsUsable = await migrator.query("SELECT has_table_privilege($1, 'migration_probe', 'SELECT') AND has_table_privilege($1, 'migration_probe', 'INSERT') AS allowed", [appRole]);
      assert.equal(newObjectIsUsable.rows[0].allowed, true);
    } finally {
      await migrator.end();
    }
  } finally {
    await admin.query(`DROP DATABASE IF EXISTS "${db}" WITH (FORCE)`).catch(() => {});
    await admin.query(`DROP ROLE IF EXISTS "${migratorRole}"`).catch(() => {});
    await admin.query(`DROP ROLE IF EXISTS "${appRole}"`).catch(() => {});
    await admin.end();
  }
});

test("backup and restore-check scripts dump and restore a temporary PostgreSQL database", {
  skip: !adminUrl,
}, async () => {
  const suffix = `${process.pid}_${Date.now()}`.replaceAll("-", "_");
  const sourceDb = `vnutri_ops_source_${suffix}`;
  const restoreDb = `vnutri_${suffix}_restore_test`;
  const admin = new Client({ connectionString: adminUrl });
  const directory = await mkdtemp(join(tmpdir(), "vnutri-backup-restore-test-"));
  const bin = join(directory, "bin");
  const archive = join(directory, "s3-object.dump");
  await mkdir(bin);
  const sourceUrl = new URL(adminUrl);
  sourceUrl.pathname = `/${sourceDb}`;
  try {
    await admin.connect();
    await admin.query(`CREATE DATABASE "${sourceDb}"`);
    const source = new Client({ connectionString: sourceUrl.toString() });
    await source.connect();
    try {
      await source.query("CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT NOT NULL)");
      await source.query("INSERT INTO users VALUES (41, 'backup-proof@example.test')");
    } finally {
      await source.end();
    }

    const aws = [
      "#!/bin/sh",
      'if [ "$4" = ls ]; then echo \'2026-01-01 00:00:00 10 vnutri-test.dump\'; exit 0; fi',
      'for arg do previous="$target"; target="$arg"; done',
      'if echo "$previous" | grep -q "^s3://"; then cp "$AWS_DUMP_PATH" "$target"; else cp "$previous" "$AWS_DUMP_PATH"; fi',
      "",
    ].join("\n");
    await writeFile(join(bin, "aws"), aws);
    await chmod(join(bin, "aws"), 0o755);
    const appEnv = join(directory, "app.env");
    const backupEnv = join(directory, "backup.env");
    const backupDir = join(directory, "local-backups");
    await writeFile(appEnv, `AUTH_DATABASE_URL=${sourceUrl.toString()}\n`);
    await writeFile(backupEnv, "VNUTRI_BACKUP_BUCKET=unit-test-bucket\nVNUTRI_BACKUP_PREFIX=postgres\nS3_ENDPOINT_URL=https://unit-test.invalid\n");
    const sharedEnv = {
      ...process.env,
      PATH: `${bin}:${process.env.PATH}`,
      APP_ENV_FILE: appEnv,
      BACKUP_ENV_FILE: backupEnv,
      LOG_FILE: join(directory, "operation.log"),
      VNUTRI_BACKUP_LOCAL_DIR: backupDir,
      AWS_DUMP_PATH: archive,
      PGHOST: new URL(adminUrl).hostname,
      PGPORT: new URL(adminUrl).port || "5432",
      PGUSER: new URL(adminUrl).username,
      PGPASSWORD: decodeURIComponent(new URL(adminUrl).password),
    };
    const backupResult = spawnSync("bash", [join(root, "scripts/server/backup-postgres.sh")], { env: sharedEnv, encoding: "utf8" });
    assert.equal(backupResult.status, 0, `${backupResult.stdout}\n${backupResult.stderr}`);
    assert.equal((await readFile(archive)).length > 100, true);

    const restoreResult = spawnSync("bash", [join(root, "scripts/server/test-restore-postgres.sh"), "--keep-db"], {
      env: { ...sharedEnv, TEST_DB: restoreDb, POSTGRES_OS_USER: process.env.USER },
      encoding: "utf8",
    });
    assert.equal(restoreResult.status, 0, `${restoreResult.stdout}\n${restoreResult.stderr}`);
    const restoredUrl = new URL(adminUrl);
    restoredUrl.pathname = `/${restoreDb}`;
    const restored = new Client({ connectionString: restoredUrl.toString() });
    await restored.connect();
    try {
      const rows = await restored.query("SELECT email FROM users WHERE id = 41");
      assert.equal(rows.rows[0].email, "backup-proof@example.test");
    } finally {
      await restored.end();
    }
  } finally {
    if (admin._connected) {
      await admin.query(`DROP DATABASE IF EXISTS "${restoreDb}" WITH (FORCE)`).catch(() => {});
      await admin.query(`DROP DATABASE IF EXISTS "${sourceDb}" WITH (FORCE)`).catch(() => {});
      await admin.end();
    }
    await rm(directory, { recursive: true, force: true });
  }
});
