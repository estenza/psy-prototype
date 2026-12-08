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

test("Postbox real mode is required by the latest auth migration and env example", async () => {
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
  assert.equal(expectedLatestMigration, "0028_admin_content_section_views");
  assert.match(envExample, /EMAIL_DELIVERY_MODE=real/);
  assert.match(envExample, /EMAIL_PROVIDER=postbox/);
  assert.match(envExample, /POSTBOX_API_KEY_ID=/);
  assert.match(envExample, /POSTBOX_API_KEY_SECRET=/);
});

test("demo mode short-circuits email before configuration, SMTP or Telegram providers", async () => {
  const service = await readProjectFile("src/lib/email/email-service.ts");
  const demoGate = service.indexOf('if (process.env.DEMO_MODE === "true")');
  const configRead = service.indexOf("getEmailDeliveryConfig()", demoGate);
  const smtpCall = service.indexOf("sendEmailViaSmtp", demoGate);
  const telegramCall = service.indexOf("sendViaTelegram", demoGate);
  assert.ok(demoGate >= 0);
  assert.ok(configRead > demoGate);
  assert.ok(smtpCall > demoGate);
  assert.ok(telegramCall > demoGate);
  assert.match(service.slice(demoGate, configRead), /provider: "console", status: "skipped"/);
  assert.doesNotMatch(service.slice(demoGate, configRead), /console\.info|fetch\(|sendEmailViaSmtp|sendViaTelegram/);
});

test("demo mode blocks Yandex OAuth token exchange before external API calls", async () => {
  const route = await readProjectFile("src/app/api/auth/yandex/sign-in/route.ts");
  const demoGate = route.indexOf('if (process.env.DEMO_MODE === "true")');
  const yandexCall = route.indexOf("await createSessionFromYandexToken");
  assert.ok(demoGate >= 0);
  assert.ok(yandexCall > demoGate);
  assert.match(route.slice(demoGate, yandexCall), /status: 403/);
});

test("demo mode disables background outbox processing and Yandex config exposure", async () => {
  const worker = await readProjectFile("src/app/api/domain-events/process/route.ts");
  const workerGate = worker.indexOf('if (process.env.DEMO_MODE === "true")');
  assert.ok(workerGate >= 0 && workerGate < worker.indexOf("processNotificationEvents("));
  assert.match(worker.slice(workerGate, worker.indexOf("processNotificationEvents(")), /status: 403/);

  const yandexConfig = await readProjectFile("src/app/api/auth/yandex/config/route.ts");
  const yandexGate = yandexConfig.indexOf('if (process.env.DEMO_MODE === "true")');
  assert.ok(yandexGate >= 0 && yandexGate < yandexConfig.indexOf("readYandexClientId()"));
  assert.match(yandexConfig.slice(yandexGate, yandexConfig.indexOf("readYandexClientId()")), /enabled: false/);
});

test("demo mode avoids Yandex preconnects and client-side view mutations", async () => {
  const layout = await readProjectFile("src/app/layout.tsx");
  const tracker = await readProjectFile("src/features/feed/hooks/use-post-view-tracker.ts");
  assert.match(layout, /data-demo=\{demoMode \? "true" : undefined\}/);
  assert.match(layout, /!demoMode \? \(/);
  assert.match(tracker, /document\.documentElement\.dataset\.demo === "true"/);
});
