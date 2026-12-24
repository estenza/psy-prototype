import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";

const repositoryRoot = process.cwd();
const backupScript = path.join(repositoryRoot, "scripts/server/backup-postgres.sh");
const restoreScript = path.join(repositoryRoot, "scripts/server/test-restore-postgres.sh");

async function writeExecutable(filePath, contents) {
  await writeFile(filePath, contents, { mode: 0o700 });
  await chmod(filePath, 0o700);
}

function runScript(scriptPath, env) {
  return spawnSync("bash", [scriptPath], {
    cwd: repositoryRoot,
    encoding: "utf8",
    env: { ...process.env, ...env },
  });
}

test("daily backup succeeds locally without S3 credentials and rotates to the configured count", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "vnutri-local-backup-"));
  const bin = path.join(root, "bin");
  const backupDirectory = path.join(root, "backups");
  await mkdir(bin);
  await mkdir(backupDirectory);
  const awsCalled = path.join(root, "aws-called");

  await writeExecutable(path.join(bin, "pg_dump"), `#!/usr/bin/env bash
set -eu
while [[ $# -gt 0 ]]; do
  if [[ "$1" == "-f" ]]; then shift; printf 'mock postgres archive\\n' > "$1"; exit 0; fi
  shift
done
exit 2
`);
  await writeExecutable(path.join(bin, "pg_restore"), `#!/usr/bin/env bash
set -eu
[[ "$1" == "--list" && -s "$2" ]]
`);
  await writeExecutable(path.join(bin, "aws"), `#!/usr/bin/env bash
touch '${awsCalled}'
exit 99
`);

  for (let index = 1; index <= 5; index += 1) {
    await writeFile(path.join(backupDirectory, `vnutri-2020010${index}T000000Z.dump`), "old backup");
  }
  const appEnv = path.join(root, "app.env");
  const backupEnv = path.join(root, "backup.env");
  await writeFile(appEnv, "AUTH_DATABASE_URL=postgres://test:test@127.0.0.1/vnutri\n");
  await writeFile(backupEnv, `VNUTRI_BACKUP_LOCAL_DIR=${backupDirectory}\nVNUTRI_BACKUP_RETENTION_COUNT=3\n`);

  try {
    const result = runScript(backupScript, {
      APP_ENV_FILE: appEnv,
      BACKUP_ENV_FILE: backupEnv,
      LOG_FILE: path.join(root, "logs/backup.log"),
      PATH: `${bin}:${process.env.PATH}`,
      AWS_ACCESS_KEY_ID: "",
      AWS_SECRET_ACCESS_KEY: "",
      S3_ENDPOINT_URL: "",
      VNUTRI_BACKUP_BUCKET: "",
    });

    assert.equal(result.status, 0, result.stderr || result.stdout);
    const backups = (await readdir(backupDirectory)).filter((name) => name.endsWith(".dump")).sort();
    assert.equal(backups.length, 3);
    assert.match(result.stdout, /External storage is not configured; keeping local backup only/);
    assert.equal(await stat(backupDirectory).then((info) => info.mode & 0o777), 0o700);
    assert.equal(await stat(path.join(backupDirectory, backups.at(-1))).then((info) => info.mode & 0o777), 0o600);
    await assert.rejects(readFile(awsCalled));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("restore check restores the latest local archive without S3 and removes its temporary database", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "vnutri-local-restore-"));
  const bin = path.join(root, "bin");
  const backupDirectory = path.join(root, "backups");
  await mkdir(bin);
  await mkdir(backupDirectory);
  const calls = path.join(root, "database-commands.log");
  const awsCalled = path.join(root, "aws-called");
  await writeFile(path.join(backupDirectory, "vnutri-20260101T000000Z.dump"), "mock postgres archive");
  await writeFile(path.join(backupDirectory, "vnutri-20260102T000000Z.dump"), "latest mock postgres archive");

  await writeExecutable(path.join(bin, "sudo"), `#!/usr/bin/env bash
set -eu
[[ "$1" == "-u" ]]
shift 2
exec "$@"
`);
  await writeExecutable(path.join(bin, "chown"), `#!/usr/bin/env bash
exit 0
`);
  await writeExecutable(path.join(bin, "pg_restore"), `#!/usr/bin/env bash
set -eu
if [[ "$1" == "--list" ]]; then [[ -s "$2" ]]; else printf 'restore\\n' >> '${calls}'; fi
`);
  await writeExecutable(path.join(bin, "createdb"), `#!/usr/bin/env bash
printf 'create:%s\\n' "$1" >> '${calls}'
`);
  await writeExecutable(path.join(bin, "dropdb"), `#!/usr/bin/env bash
printf 'drop:%s\\n' "$1" >> '${calls}'
`);
  await writeExecutable(path.join(bin, "psql"), `#!/usr/bin/env bash
case "$*" in
  *to_regclass*) printf 't\\n' ;;
  *) printf '0\\n' ;;
esac
`);
  await writeExecutable(path.join(bin, "aws"), `#!/usr/bin/env bash
touch '${awsCalled}'
exit 99
`);

  const appEnv = path.join(root, "app.env");
  const backupEnv = path.join(root, "backup.env");
  await writeFile(appEnv, "AUTH_DATABASE_URL=postgres://test:test@127.0.0.1/vnutri\n");
  await writeFile(backupEnv, `VNUTRI_BACKUP_LOCAL_DIR=${backupDirectory}\n`);

  try {
    const result = runScript(restoreScript, {
      APP_ENV_FILE: appEnv,
      BACKUP_ENV_FILE: backupEnv,
      LOG_FILE: path.join(root, "logs/restore.log"),
      PATH: `${bin}:${process.env.PATH}`,
      TEST_DB: "vnutri_restore_test",
      VNUTRI_RESTORE_TMP_ROOT: root,
      AWS_ACCESS_KEY_ID: "",
      AWS_SECRET_ACCESS_KEY: "",
      S3_ENDPOINT_URL: "",
      VNUTRI_BACKUP_BUCKET: "",
    });

    assert.equal(result.status, 0, result.stderr || result.stdout);
    assert.match(result.stdout, /Testing local backup vnutri-20260102T000000Z\.dump/);
    assert.match(result.stdout, /no public tables yet/);
    assert.match(result.stdout, /Restore check completed/);
    const commands = await readFile(calls, "utf8");
    assert.match(commands, /create:vnutri_restore_test/);
    assert.match(commands, /restore/);
    assert.match(commands, /drop:vnutri_restore_test/);
    await assert.rejects(readFile(awsCalled));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
