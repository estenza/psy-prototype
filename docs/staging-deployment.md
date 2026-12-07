# Staging Deployment Note

## Staging Architecture

Staging reuses the same Yandex Cloud pattern as production:

- Docker image in the existing Container Registry
- Serverless Container as runtime target
- API Gateway in front of the container
- Custom subdomain for browser review

Staging is separated from production by:

- separate branch trigger: `develop`
- separate image tag: `cr.yandex/crphtumcsi9us93u61ir/psy:staging`
- separate Serverless Container: `psy-staging-container`
- separate API Gateway: `psy-staging-gateway`
- separate custom hostname target: `staging.vnutri.live`
- separate runtime environment variables for auth URL and auth database

Production resources remain unchanged.

## Created Yandex Cloud Resources

- Serverless Container:
  - name: `psy-staging-container`
  - id: `bbau5donub8hrok6eqoc`
  - default URL: `https://bbau5donub8hrok6eqoc.containers.yandexcloud.net/`
- API Gateway:
  - name: `psy-staging-gateway`
  - id: `d5d6qfoc60m48deqn2q7`
  - default gateway URL: `https://d5d6qfoc60m48deqn2q7.l3hh3szr.apigw.yandexcloud.net`
- Managed certificate request:
  - name: `vnutri-live-staging-cert`
  - id: `fpqed1r4fbmspgi2219k`
  - domain: `staging.vnutri.live`

## Branch Mapping

- `develop` branch -> staging deploy
- `main` branch -> production deploy
- `feature/*` branches -> PRs into `develop`
- `hotfix/*` branches -> PRs into `main`, then merge back into `develop`

GitHub Actions workflows:

- `.github/workflows/deploy-staging.yml`
- `.github/workflows/deploy-production.yml`

Shared GitHub Actions setup instructions live in
[github-actions-deploy-setup.md](./github-actions-deploy-setup.md).

## Staging Deploy Flow

1. Push to `develop`
2. GitHub Actions authenticates to Yandex Cloud with the `YC_SA_JSON_CREDENTIALS`
   secret from the `staging` GitHub Environment
3. Docker Buildx builds `linux/amd64`
4. Image is pushed to `cr.yandex/crphtumcsi9us93u61ir/psy:staging`
5. New revision is deployed to `psy-staging-container`
6. Smoke check runs against `https://staging.vnutri.live`
7. UI is reviewed on `https://staging.vnutri.live`

## DNS Records For Staging

The DNS zone `vnutri.live` already exists in Yandex Cloud DNS, and the staging
records were added there.

Current staging DNS records:

- `_acme-challenge.staging.vnutri.live. 300 CNAME fpqed1r4fbmspgi2219k.cm.yandexcloud.net.`
- `staging.vnutri.live. 300 CNAME d5d6qfoc60m48deqn2q7.l3hh3szr.apigw.yandexcloud.net.`

If you later move DNS away from Yandex Cloud, these are the exact records that
must exist at the registrar or external DNS provider.

## Staging Environment Variables

The GitHub Actions workflow sets these values on new staging container
revisions:

- `APP_ENV=staging`
- `GIT_COMMIT` from the GitHub Actions commit SHA
- `AUTH_APP_URL=https://staging.vnutri.live`
- `AUTH_DATABASE_URL` from the `staging` GitHub Environment

Variables that should be configured separately for staging vs production if you
enable them:

- `APP_ENV`
- `GIT_COMMIT`
- `AUTH_APP_URL`
- `AUTH_DATABASE_URL`
- `EMAIL_DELIVERY_MODE`
- `EMAIL_PROVIDER`
- `EMAIL_FROM`
- `EMAIL_REPLY_TO`
- `POSTBOX_SMTP_HOST`
- `POSTBOX_SMTP_PORT`
- `POSTBOX_API_KEY_ID`
- `POSTBOX_API_KEY_SECRET`
- `DOMAIN_EVENTS_WORKER_SECRET`
- `TELEGRAM_BOT_TOKEN`
- `TELEGRAM_CHAT_ID`
- `AUTH_INITIAL_MODERATOR_EMAILS`
- `HYVOR_TALK_WEBSITE_ID`
- `HYVOR_TALK_DATA_API_KEY`
- `HYVOR_TALK_CONSOLE_API_KEY`
- `HYVOR_TALK_DATA_API_PUBLIC`

Notes:

- Staging uses the same public brand as production. `APP_ENV=staging` must not add staging-only logo labels or brand markers.
- Staging auth should use a shared PostgreSQL database via `AUTH_DATABASE_URL`, not per-container SQLite under `/tmp`.
- If you want staging comments to be isolated from production comments, use a separate Hyvor website and separate Hyvor API keys.
- SMTP settings should be separate if staging should send password reset emails without touching production mail flow.
- The `/` route is forced dynamic so staging does not keep serving stale environment-specific UI after a fresh deploy.

## Certificate And Domain Status

- Managed certificate `fpqed1r4fbmspgi2219k` for `staging.vnutri.live` is
  `ISSUED`
- `staging.vnutri.live` is attached to `psy-staging-gateway`
- HTTPS is live on `https://staging.vnutri.live`

## GitHub Environment Setup

Create a GitHub Environment named `staging` and add:

- `YC_SA_JSON_CREDENTIALS`
  Yandex Cloud authorized key JSON for service account `ajeh4qnls5se5raj12ua`
- `AUTH_DATABASE_URL`
  PostgreSQL connection string for the staging auth database

Recommended runtime secrets for staging parity:

- `DOMAIN_EVENTS_WORKER_SECRET`
- `HYVOR_TALK_DATA_API_KEY`
- `HYVOR_TALK_CONSOLE_API_KEY`
- `EMAIL_DELIVERY_MODE`
- `EMAIL_PROVIDER`
- `EMAIL_FROM`
- `EMAIL_REPLY_TO`
- `POSTBOX_SMTP_HOST`
- `POSTBOX_SMTP_PORT`
- `POSTBOX_API_KEY_ID`
- `POSTBOX_API_KEY_SECRET`
- `TELEGRAM_BOT_TOKEN`
- `TELEGRAM_CHAT_ID`

Missing staging runtime feature secrets produce workflow warnings, not deploy
failures. The workflow fails fast only for the Yandex auth key and
`AUTH_DATABASE_URL`.

Routine staging deploys should go through GitHub Actions. The local
`scripts/deploy-staging.sh` flow is only an emergency fallback.

## Staging Verification Checklist For `ADMIN_ACCESS_KEY`

Pre-checks before enabling key:

1. Confirm admin host is explicitly configured in staging runtime:
   - `ADMIN_APP_HOST` (preferred) or `ADMIN_APP_URL`
2. Confirm `ADMIN_ALLOWED_EMAILS` contains at least one real operator email.
3. Confirm operator account is moderator/admin-capable in app data.

Enable key in staging:

1. Set `ADMIN_ACCESS_KEY` in GitHub `staging` Environment secrets.
2. Push to `develop` and wait for `Deploy Staging` workflow success.

Verify behavior (replace placeholders with real hosts/emails, never paste key in logs):

1. Admin host sign-in without key -> denied:
   - `curl -i -X POST "https://<admin-host>/api/auth/sign-in" -H "content-type: application/json" --data '{"email":"<allowlisted-email>","password":"<password>"}'`
2. Admin host sign-in with wrong key -> denied:
   - add `-H "x-admin-access-key: wrong-value"` and verify deny.
3. Admin host sign-in with correct key but non-allowlisted or non-moderator user -> denied.
4. Admin host sign-in with correct key + allowlisted moderator user -> success.
   - browser flow: open `https://<admin-host>/sign-in`, enter email/password and access key, then confirm `/admin/users` opens without extra manual headers because the server stores the validated key in a secure cookie.
5. Admin page/API access without key -> denied:
   - `curl -i "https://<admin-host>/admin/users"`
   - `curl -i "https://<admin-host>/api/admin/users"`
6. Admin API with wrong key -> denied:
   - add `-H "x-admin-access-key: wrong-value"` to `/api/admin/users`.
7. Non-admin host still blocks admin paths:
   - `curl -i "https://<public-host>/admin/users"` -> blocked as before.
8. Rate limit still works:
   - repeat failed admin sign-in requests > limit within window and verify `429 Too many requests`.

## Legacy Branch Cleanup

The active staging branch is now `develop`.

The legacy remote `staging` branch has been removed from the active workflow and
should not be used anymore.

If an older local clone still has a `staging` branch, clean it up like this:

```bash
git fetch origin --prune
git branch -m staging develop
git branch --set-upstream-to=origin/develop develop
```

If you already have a local `develop` branch, simply delete the old local
`staging` branch after confirming it has no unique commits.
