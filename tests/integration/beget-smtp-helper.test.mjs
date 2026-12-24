import assert from "node:assert/strict";
import { chmod, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";

const root = process.cwd();
const helperPath = path.join(root, "scripts/server/configure-beget-smtp.py");

test("SMTP helper safely writes shell-special passwords to protected app.env", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "vnutri-beget-smtp-helper-"));
  const envFile = path.join(directory, "app.env");
  const marker = path.join(directory, "command-was-not-executed");
  const testPassword = `test '$() ; touch ${marker} #`;
  await writeFile(envFile, "EMAIL_PROVIDER=postbox\nAUTH_SMTP_PASSWORD=old-value\n", { mode: 0o640 });
  await chmod(envFile, 0o640);

  const pythonSource = `import importlib.util, pathlib, sys
spec = importlib.util.spec_from_file_location("beget_smtp_helper", sys.argv[1])
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
module.ENV_FILE = pathlib.Path(sys.argv[2])
module.update_app_env(sys.argv[3])
`;

  try {
    const result = spawnSync("python3", ["-c", pythonSource, helperPath, envFile, testPassword], { encoding: "utf8" });
    assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);

    const sourced = spawnSync("bash", ["-c", 'set -a; source "$1"; printf "%s\\n%s\\n%s\\n" "$EMAIL_PROVIDER" "$EMAIL_FROM" "$AUTH_SMTP_PASSWORD"', "bash", envFile], { encoding: "utf8" });
    assert.equal(sourced.status, 0, sourced.stderr);
    assert.deepEqual(sourced.stdout.trimEnd().split("\n"), ["smtp", "noreply@vadimzaripov.ru", testPassword]);
    assert.equal(await stat(envFile).then((info) => info.mode & 0o777), 0o640);
    await assert.rejects(readFile(marker));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
