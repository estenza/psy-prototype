import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, readFile, rm, symlink, writeFile, readlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";

const root = process.cwd();

async function makeFakeCommands(directory) {
  for (const [command, body] of Object.entries({
    systemctl: '#!/bin/sh\nexit 0\n',
    curl: '#!/bin/sh\nexit 0\n',
    sleep: '#!/bin/sh\nexit 0\n',
    mv: '#!/bin/sh\nif [ "$1" = -Tf ]; then shift; rm -f "$2"; exec /bin/mv "$1" "$2"; fi\nexec /bin/mv "$@"\n',
    sudo: '#!/bin/sh\nprintf "%s\\n" "$*" > "$SUDO_CAPTURE"\nexit 0\n',
  })) {
    const path = join(directory, command);
    await writeFile(path, body);
    await chmod(path, 0o755);
  }
}

test("release rollback uses the recorded previous target exactly once and safely handles first deploy", async () => {
  const directory = await mkdtemp(join(tmpdir(), "vnutri-rollback-test-"));
  try {
    const bin = join(directory, "bin");
    const app = join(directory, "app");
    await mkdir(bin);
    await makeFakeCommands(bin);
    await mkdir(join(app, "releases", "older-sha"), { recursive: true });
    await mkdir(join(app, "releases", "active-sha"));
    await mkdir(join(app, "releases", "newer-mtime-decoy"));
    await symlink(join(app, "releases", "active-sha"), join(app, "current"));
    await writeFile(join(app, "previous-release"), join(app, "releases", "older-sha"));
    const env = { ...process.env, APP_ROOT: app, PATH: `${bin}:${process.env.PATH}` };
    const script = join(root, "scripts/server/deploy-release.sh");

    const rollback = spawnSync("bash", [script, "rollback"], { env, encoding: "utf8" });
    assert.equal(rollback.status, 0, rollback.stderr);
    assert.equal(await readlink(join(app, "current")), join(app, "releases", "older-sha"));
    await assert.rejects(readFile(join(app, "previous-release")));

    const repeatedRollback = spawnSync("bash", [script, "rollback"], { env, encoding: "utf8" });
    assert.equal(repeatedRollback.status, 2);
    assert.equal(await readlink(join(app, "current")), join(app, "releases", "older-sha"));

    await rm(join(app, "previous-release"), { force: true });
    const firstDeployRollback = spawnSync("bash", [script, "rollback"], { env, encoding: "utf8" });
    assert.equal(firstDeployRollback.status, 2);
    assert.equal(await readlink(join(app, "current")), join(app, "releases", "older-sha"));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("SSH deploy wrapper forwards only a valid release command or a rollback command", async () => {
  const directory = await mkdtemp(join(tmpdir(), "vnutri-wrapper-test-"));
  try {
    await makeFakeCommands(directory);
    const script = join(root, "infra/vm/deploy-ssh-wrapper.sh");
    const env = { ...process.env, PATH: `${directory}:${process.env.PATH}`, SUDO_CAPTURE: join(directory, "capture") };
    const rollback = spawnSync("sh", [script], { env: { ...env, SSH_ORIGINAL_COMMAND: "rollback" }, encoding: "utf8" });
    assert.equal(rollback.status, 0, rollback.stderr);
    assert.equal((await readFile(env.SUDO_CAPTURE, "utf8")).trim(), "-n /usr/local/sbin/vnutri-deploy-release rollback");
    const invalid = spawnSync("sh", [script], { env: { ...env, SSH_ORIGINAL_COMMAND: "release invalid" }, encoding: "utf8" });
    assert.equal(invalid.status, 2);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("PostgreSQL setup passes both role names through to the ownership and grants SQL", async () => {
  const directory = await mkdtemp(join(tmpdir(), "vnutri-postgres-setup-test-"));
  try {
    const bin = join(directory, "bin");
    const config = join(directory, "postgresql.conf");
    const capture = join(directory, "psql-args");
    await mkdir(bin);
    await writeFile(config, "# listen_addresses = '*'\n");
    const commands = {
      id: '#!/bin/sh\n[ "$1" = -u ] && { echo 0; exit 0; }\nexit 0\n',
      sudo: '#!/bin/sh\nshift 2\nexec "$@"\n',
      psql: '#!/bin/sh\nprintf "%s\\n" "$*" >> "$PSQL_CAPTURE"\ncase "$*" in *"SHOW config_file;"*) printf "%s\\n" "$PG_CONFIG_FILE";; esac\n',
      systemctl: '#!/bin/sh\nexit 0\n',
      ss: '#!/bin/sh\necho "LISTEN 0 128 127.0.0.1:5432 0.0.0.0:*"\n',
      sed: "#!/bin/sh\nprintf \"listen_addresses = 'localhost'\\n\" > \"$3\"\n",
    };
    for (const [command, body] of Object.entries(commands)) {
      const path = join(bin, command);
      await writeFile(path, body);
      await chmod(path, 0o755);
    }
    const result = spawnSync("bash", [join(root, "scripts/server/setup-postgres.sh")], {
      env: {
        ...process.env,
        PATH: `${bin}:${process.env.PATH}`,
        PSQL_CAPTURE: capture,
        PG_CONFIG_FILE: config,
        VNUTRI_DB_NAME: "vnutri_test",
        VNUTRI_DB_USER: "vnutri_app",
        VNUTRI_DB_MIGRATOR_USER: "vnutri_migrator",
        VNUTRI_DB_PASSWORD: "app-password",
        VNUTRI_DB_MIGRATOR_PASSWORD: "migrator-password",
      },
      encoding: "utf8",
    });
    assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
    const psqlArgs = await readFile(capture, "utf8");
    assert.match(psqlArgs, /-v db_user=vnutri_app/);
    assert.match(psqlArgs, /-v db_migrator=vnutri_migrator/);
    assert.match(await readFile(config, "utf8"), /listen_addresses = 'localhost'/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("restore-check refuses a TEST_DB that matches the production database before dropping anything", async () => {
  const directory = await mkdtemp(join(tmpdir(), "vnutri-restore-safety-test-"));
  try {
    const appEnv = join(directory, "app.env");
    const backupEnv = join(directory, "backup.env");
    const capture = join(directory, "commands");
    await writeFile(appEnv, "AUTH_DATABASE_URL=postgresql://vnutri_app:private-value@127.0.0.1/live_restore_test\n");
    await writeFile(backupEnv, "VNUTRI_BACKUP_BUCKET=test-bucket\nS3_ENDPOINT_URL=https://example.invalid\n");
    const result = spawnSync("bash", [join(root, "scripts/server/test-restore-postgres.sh")], {
      env: {
        ...process.env,
        APP_ENV_FILE: appEnv,
        BACKUP_ENV_FILE: backupEnv,
        TEST_DB: "live_restore_test",
        LOG_FILE: join(directory, "log"),
        SUDO_CAPTURE: capture,
      },
      encoding: "utf8",
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /matches the production database/);
    await assert.rejects(readFile(capture));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("restore archive is placed in a private directory owned by the configured restore user", async () => {
  const directory = await mkdtemp(join(tmpdir(), "vnutri-restore-permissions-test-"));
  try {
    const appEnv = join(directory, "app.env");
    const backupEnv = join(directory, "backup.env");
    const bin = join(directory, "bin");
    const commands = join(directory, "commands");
    const logFile = join(directory, "restore.log");
    await mkdir(bin);
    await makeFakeCommands(bin);
    const awsScript = [
      "#!/bin/sh",
      'if [ "$4" = ls ]; then echo \'2026-01-01 00:00:00 10 vnutri-test.dump\'; else for arg do target="$arg"; done; printf data > "$target"; fi',
      "",
    ].join("\n");
    await writeFile(join(bin, "aws"), awsScript);
    await writeFile(join(bin, "pg_restore"), '#!/bin/sh\nfor arg do last=$arg; done\ntest -r "$last" || exit 7\necho "readable:$last" >> "$SUDO_CAPTURE"\n');
    await writeFile(join(bin, "psql"), '#!/bin/sh\necho f\n');
    await writeFile(join(bin, "dropdb"), '#!/bin/sh\nexit 0\n');
    await writeFile(join(bin, "createdb"), '#!/bin/sh\nexit 0\n');
    await chmod(join(bin, "aws"), 0o755);
    await chmod(join(bin, "pg_restore"), 0o755);
    await chmod(join(bin, "psql"), 0o755);
    await chmod(join(bin, "dropdb"), 0o755);
    await chmod(join(bin, "createdb"), 0o755);
    await writeFile(appEnv, "AUTH_DATABASE_URL=postgresql://vnutri_app:private-value@127.0.0.1/live_db\n");
    await writeFile(backupEnv, "VNUTRI_BACKUP_BUCKET=test-bucket\nS3_ENDPOINT_URL=https://example.invalid\n");
    const result = spawnSync("bash", [join(root, "scripts/server/test-restore-postgres.sh")], {
      env: {
        ...process.env,
        PATH: `${bin}:${process.env.PATH}`,
        APP_ENV_FILE: appEnv,
        BACKUP_ENV_FILE: backupEnv,
        TEST_DB: "vnutri_restore_test",
        LOG_FILE: logFile,
        POSTGRES_OS_USER: process.env.USER,
        VNUTRI_RESTORE_TMP_ROOT: tmpdir(),
        SUDO_CAPTURE: commands,
      },
      encoding: "utf8",
    });
    assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
    assert.match(await readFile(commands, "utf8"), /readable:.*vnutri-.*\.dump/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("domain-event worker script calls the API with the same configured worker secret", async () => {
  const directory = await mkdtemp(join(tmpdir(), "vnutri-domain-worker-test-"));
  try {
    const appEnv = join(directory, "app.env");
    const capture = join(directory, "curl-args");
    const curl = join(directory, "curl");
    await writeFile(appEnv, "DOMAIN_EVENTS_WORKER_SECRET=worker-secret\nPORT=3210\n");
    await writeFile(curl, '#!/bin/sh\nprintf "%s\\n" "$@" > "$CURL_CAPTURE"\n');
    await chmod(curl, 0o755);
    const result = spawnSync("bash", [join(root, "scripts/server/process-domain-events.sh")], {
      env: { ...process.env, APP_ENV_FILE: appEnv, CURL_CAPTURE: capture, PATH: `${directory}:${process.env.PATH}` },
      encoding: "utf8",
    });
    assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
    const args = await readFile(capture, "utf8");
    assert.match(args, /x-domain-events-secret: worker-secret/);
    assert.match(args, /127\.0\.0\.1:3210\/api\/domain-events\/process/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
