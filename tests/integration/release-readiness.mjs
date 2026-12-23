import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const rootDir = process.cwd();

test("deploy workflow verifies trusted host key, commit SHA, and triggers rollback on failure", () => {
  const workflow = readFileSync(join(rootDir, ".github/workflows/deploy-production.yml"), "utf8");

  assert.match(workflow, /BEGET_SSH_HOST_KEY/, "Workflow must require BEGET_SSH_HOST_KEY");
  assert.doesNotMatch(workflow, /ssh-keyscan/, "Workflow must not blindly trust ssh-keyscan");
  assert.match(workflow, /health\.commit !== process\.env\.EXPECTED_COMMIT/, "Workflow must verify deployed commit SHA");
  assert.match(workflow, /if:\s*failure\(\)/, "Workflow must trigger rollback on external health check failure");
  assert.match(workflow, /"rollback"/, "Workflow must invoke server rollback command");
});

test("health route falls back to .release-commit when GIT_COMMIT env is unset", () => {
  const healthRoute = readFileSync(join(rootDir, "src/app/api/health/route.ts"), "utf8");

  assert.match(healthRoute, /\.release-commit/, "Health route must read .release-commit fallback");
});

test("server setup separates migrator and app PostgreSQL roles", () => {
  const setupPg = readFileSync(join(rootDir, "scripts/server/setup-postgres.sh"), "utf8");

  assert.match(setupPg, /vnutri_migrator/, "setup-postgres.sh must create migrator role");
  assert.match(setupPg, /REVOKE CREATE ON SCHEMA public FROM PUBLIC, :"db_user"/, "App role must not have CREATE on public schema");
});
