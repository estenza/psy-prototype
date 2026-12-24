import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";

const projectRoot = process.cwd();

async function readProjectFile(path) {
  return readFile(join(projectRoot, path), "utf8");
}

test("email templates include every transactional scenario", async () => {
  const source = await readProjectFile("src/lib/email/email-templates.ts");
  const requiredTemplates = [
    "auth_otp",
    "email_change_otp",
    "email_changed",
    "password_reset",
    "specialist_application_email_code",
    "specialist_application_received",
    "specialist_application_rejected",
    "specialist_application_review_passed",
  ];

  for (const template of requiredTemplates) {
    assert.match(source, new RegExp(`"${template}"`));
  }
});

test("email events schema stores metadata without message bodies or OTP codes", async () => {
  const migration = await readProjectFile("database/migrations/0027_email_events.sql");
  const eventWriter = await readProjectFile("src/lib/email/email-events.ts");
  const emailEventsSchema = migration.split("DO $$")[0];
  const requiredCategories = [
    "auth",
    "security",
    "specialist_application",
    "moderation",
    "system",
  ];
  const requiredStatuses = ["queued", "sent", "failed", "skipped"];
  const requiredProviders = ["postbox", "telegram", "console", "disabled"];

  assert.match(migration, /CREATE TABLE IF NOT EXISTS email_events/);
  assert.doesNotMatch(
    emailEventsSchema,
    /^\s*(html|body_html|body_text|message_body|text|code|otp|otp_code|code_hash)\s+/im,
  );
  assert.doesNotMatch(eventWriter, /\b(html|text|body|codeHash|code_hash)\b/);

  for (const category of requiredCategories) {
    assert.match(migration, new RegExp(`'${category}'`));
  }

  for (const status of requiredStatuses) {
    assert.match(migration, new RegExp(`'${status}'`));
  }

  for (const provider of requiredProviders) {
    assert.match(migration, new RegExp(`'${provider}'`));
  }
});

test("SMTP Beget real mode is configured by default and Yandex OAuth remains disabled", async () => {
  const postgresSource = await readProjectFile("src/lib/auth-postgres.ts");
  const envExample = await readProjectFile("infra/vm/app.env.example");
  const migrationFiles = (await readdir(join(projectRoot, "database/migrations")))
    .filter((name) => /^\d+_[\w-]+\.sql$/.test(name))
    .sort();
  const expectedLatestMigration = migrationFiles.at(-1)?.replace(/\.sql$/, "");

  assert.match(
    postgresSource,
    /LATEST_AUTH_POSTGRES_MIGRATION\s*=\s*readAuthPostgresMigrationFiles\(\)\.at\(-1\)\?\.version/,
  );
  assert.equal(expectedLatestMigration, "0029_auth_rate_limits");
  assert.match(envExample, /EMAIL_DELIVERY_MODE=real/);
  assert.match(envExample, /EMAIL_PROVIDER=smtp/);
  assert.match(envExample, /AUTH_SMTP_HOST=smtp\.beget\.com/);
  assert.match(envExample, /AUTH_SMTP_PORT=465/);
  assert.match(envExample, /AUTH_SMTP_SECURE=true/);
  assert.match(envExample, /AUTH_SMTP_PASSWORD=/);
  assert.match(envExample, /YANDEX_OAUTH_ENABLED=false/);
});

test("production integration endpoints retain configured email, OAuth and worker flows", async () => {
  const service = await readProjectFile("src/lib/email/email-service.ts");
  assert.ok(service.indexOf("getEmailDeliveryConfig()") >= 0);
  assert.ok(service.indexOf("sendEmailViaSmtp") >= 0);
  assert.ok(service.indexOf("sendViaTelegram") >= 0);

  const yandexSignIn = await readProjectFile("src/app/api/auth/yandex/sign-in/route.ts");
  assert.match(yandexSignIn, /createSessionFromYandexToken/);

  const worker = await readProjectFile("src/app/api/domain-events/process/route.ts");
  assert.match(worker, /processNotificationEvents\(/);

  const yandexConfig = await readProjectFile("src/app/api/auth/yandex/config/route.ts");
  assert.match(yandexConfig, /readYandexClientId\(\)/);
});
