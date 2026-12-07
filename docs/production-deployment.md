# Production Deployment Note

## Active Strategy

Production remains on the managed Yandex Cloud setup. The cancelled VM migration
track must not be used for production cutover, DNS changes, database migration,
or routine deploys.

Active production decisions:

- runtime: Yandex Cloud Serverless Container behind API Gateway;
- public hosts: `vnutri.live` and `www.vnutri.live`;
- storage: Managed PostgreSQL via `AUTH_DATABASE_URL`;
- deploy: GitHub Actions on every push/merge to `main`;
- image source: Yandex Container Registry;
- rollback: previous Git commit through `main` or previous Serverless Container
  revision/image in Yandex Cloud;
- no manual VM deployment flow in the official production path.

The archived VM plan is kept only for reference in
[vm-production-runbook.md](./vm-production-runbook.md).

## Current Infrastructure

- Container name: `psy-container`
- Container id: `bbalp9df2q9b56tqigvp`
- Gateway name: `psy-gateway`
- Gateway id: `d5dqi918kcelngt3lkeu`
- Gateway spec snapshot: `infra/api-gateway/psy-gateway.openapi.yaml`
- Registry name: `psy-registry`
- Registry id: `crphtumcsi9us93u61ir`
- Image: `cr.yandex/crphtumcsi9us93u61ir/psy:latest`
- Certificate id: `fpq9amocodok2u2kttnn`
- Service account name: `psy-sa`
- Service account id: `ajeh4qnls5se5raj12ua`
- Production URLs:
  - `https://vnutri.live`
  - `https://www.vnutri.live`

## Current Redirect Behavior

`www.vnutri.live` is redirected permanently to `https://vnutri.live` in `next.config.ts` using a host-based Next.js redirect. This keeps the existing Yandex Cloud API Gateway and certificate setup intact while enforcing a single canonical host.

## Historical Manual Deploy Commands

These commands describe the underlying Yandex Cloud operations. They are not
the normal production deploy path. Routine production deploys must use GitHub
Actions.

`./scripts/deploy-production.sh` is kept as an emergency fallback for operators
who already have local Yandex Cloud access configured. It must not replace the
GitHub Actions flow.

## GitHub Actions Auto-Deploy

Production auto-deploy is defined in
`.github/workflows/deploy-production.yml`.

The recommended Git branch strategy for how changes reach `main` is documented
in [branch-workflow.md](./branch-workflow.md).

Shared GitHub Actions setup instructions live in
[github-actions-deploy-setup.md](./github-actions-deploy-setup.md).

Behavior:

- Trigger: every push to `main`
- Auth: `YC_SA_JSON_CREDENTIALS` from the `production` GitHub Environment
- Build: Docker Buildx builds `linux/amd64`
- Push: image is pushed to `cr.yandex/crphtumcsi9us93u61ir/psy:latest`
- Deploy: a new revision is deployed to `psy-container`
- Runtime env:
  - `APP_ENV=production`
  - `GIT_COMMIT=${{ github.sha }}`
  - `AUTH_APP_URL=https://vnutri.live`
  - `AUTH_DATABASE_URL` from GitHub Environment secret
  - `AUTH_DATABASE_SSL=false`
  - admin access, Hyvor, SMTP, Telegram, and domain-event runtime values from
    GitHub Environment secrets when configured
- Network: the container revision is attached to `enpgiiep4cceg1u2j18d`
- Verify: the workflow runs HTTP smoke check against
  `https://vnutri.live/api/health`

The deploy workflow validates required secrets before build. Optional runtime
feature secrets are checked with warnings only, so a missing optional secret
does not block deploy.

Because the workflow passes an explicit `revision-env`, GitHub Environment
secrets are the source of truth for production runtime configuration. A value
that exists only on the current Yandex revision but not in GitHub can disappear
on the next deploy.

## Managed PostgreSQL

Production data must stay in Managed PostgreSQL. Do not import production data
into a VM database and do not point production runtime at local VM PostgreSQL.

Operational expectations:

- `AUTH_DATABASE_URL` is stored as a GitHub Environment secret for
  `production`;
- production must fail fast if `AUTH_DATABASE_URL` is missing;
- migrations are tracked in `database/migrations`;
- before schema-changing deploys, verify that the deploy path applies or checks
  the latest migration consistently;
- backups and restore checks should be configured for the Managed PostgreSQL
  cluster, not for the deprecated VM-local PostgreSQL plan.

Minimum backup/restore requirement:

- confirm Managed PostgreSQL automated backups/retention are enabled;
- document the retention period, earliest restore point, and exact restore
  target procedure;
- keep at least one documented manual `pg_dump -Fc` fallback procedure;
- run a periodic restore-check into a non-production database or temporary
  cluster.

Current migration-safety note:

- the application currently calls `ensureAuthPostgresSchema()` from PostgreSQL
  query paths, and that path can apply migrations at runtime;
- `/api/health` checks database reachability and latest migration presence, but
  because it uses the same query helper it can also trigger runtime migration
  application today;
- the safer target model is deploy-time migration apply followed by runtime
  schema verification only. Do not make that change directly in production
  without a separate migration plan and rollback window.

## Rollback

Normal rollback:

1. Revert the bad commit on `main`.
2. Let GitHub Actions build and deploy the reverted revision.
3. Merge the rollback back into `develop`.

Emergency rollback:

1. Redeploy the previous known-good Serverless Container revision/image in
   Yandex Cloud.
2. Then still repair Git history with a revert on `main`.

Database rollback is separate and should not be attempted automatically after
user writes. For schema changes, prefer forward fixes or a documented
data-migration rollback plan.

### GitHub Environment Secrets

Create a GitHub Environment named `production` and add:

Required for deploy:

- `YC_SA_JSON_CREDENTIALS`
  Yandex Cloud authorized key JSON for service account `ajeh4qnls5se5raj12ua`
- `AUTH_DATABASE_URL`
  PostgreSQL connection string for the production auth database

Conditionally required for admin access:

- `ADMIN_APP_HOST` or `ADMIN_APP_URL`
  admin host/url used by the admin hardening checks
- `ADMIN_ALLOWED_EMAILS`
  required when admin access should be possible
- `ADMIN_ACCESS_KEY`
  optional extra gate; if set, the workflow requires admin host/url and
  `ADMIN_ALLOWED_EMAILS`

Recommended runtime feature secrets:

- `HYVOR_TALK_DATA_API_KEY`
  runtime Hyvor Data API key
- `HYVOR_TALK_CONSOLE_API_KEY`
  runtime Hyvor Console API key
- `DOMAIN_EVENTS_WORKER_SECRET`
  shared secret for the notification/domain-events worker endpoint

Transactional email should use Yandex Cloud Postbox in production. See
`docs/email-postbox-setup.md` for DNS and verification steps.

Postbox channel:

- `EMAIL_DELIVERY_MODE`
- `EMAIL_PROVIDER`
- `EMAIL_FROM`
- `EMAIL_REPLY_TO`
- `POSTBOX_SMTP_HOST`
- `POSTBOX_SMTP_PORT`
- `POSTBOX_API_KEY_ID`
- `POSTBOX_API_KEY_SECRET`

Telegram channel:

- `TELEGRAM_BOT_TOKEN`
- `TELEGRAM_CHAT_ID`

Routine production deploys should go through GitHub Actions. The local
`scripts/deploy-production.sh` flow is only an emergency fallback.

## Production Rollout Checklist For `ADMIN_ACCESS_KEY`

Only execute after staging verification is complete.

Pre-rollout blockers (must be confirmed first):

1. Known admin host in production (`ADMIN_APP_HOST` or `ADMIN_APP_URL`) is configured.
2. `ADMIN_ALLOWED_EMAILS` includes at least one operator email that you control.
3. That operator user has moderator/admin-capable role in production data.
4. Operator knows how to send `x-admin-access-key` in admin requests.

Enable in production:

1. Add `ADMIN_ACCESS_KEY` to GitHub Environment `production` secrets.
2. Deploy by merging/pushing to `main`.
3. Confirm `Deploy Production` workflow succeeded.

Post-deploy verification:

1. Admin host sign-in without key -> denied.
2. Admin host sign-in with wrong key -> denied.
3. Admin host sign-in with correct key + non-allowlisted/non-moderator user -> denied.
4. Admin host sign-in with correct key + allowlisted moderator user -> success.
   - browser flow: sign in through `https://<admin-host>/sign-in`, provide the access key once, then confirm the browser can open `/admin/users` using the secure cookie set by the server.
5. Admin page/API access requires key.
6. Non-admin host still blocks `/admin*` and `/api/admin*`.
7. Repeated forbidden attempts still hit rate limit (`429`).

Rollback (minimal and reversible):

1. Remove `ADMIN_ACCESS_KEY` from `production` Environment secrets.
2. Redeploy `main` to restore previous no-key behavior while keeping other admin checks.

## Auth Storage Safety

Production should not rely on SQLite inside the Docker image anymore.

The repository now:

- excludes `data/` from Docker build context
- excludes `.env*` from Docker build context
- builds with `AUTH_DATABASE_PATH=/tmp/psy-build-auth.db` so build-time auth
  access cannot create `/app/data/app.db`
- refuses to use SQLite fallback when `APP_ENV=production` and
  `AUTH_DATABASE_URL` is missing

The one-time migration path from the current baked-in production SQLite DB is
documented in [auth-storage-migration.md](./auth-storage-migration.md).
