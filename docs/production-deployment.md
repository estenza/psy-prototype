# Production deployment

Production runs on the Beget VPS. Pushes to `main` run lint, TypeScript, integration tests and a clean standalone Next.js build. GitHub Actions sends the release archive over SSH to the restricted `vnutri-deploy` account. The application environment and database credentials stay on the VPS in `/etc/vnutri/app.env`.

## VPS layout

- Application releases: `/opt/vnutri/releases/<commit>`
- Active release symlink: `/opt/vnutri/current`
- Runtime environment: `/etc/vnutri/app.env`, readable only by root and the `vnutri` service account
- systemd unit: `vnutri.service`, listening on `127.0.0.1:3210`
- Health endpoint: `/api/health`

The service account `vnutri` runs the application. The separate `vnutri-deploy` account has no interactive shell and can run only the deployment command. Install `scripts/server/deploy-release.sh` as `/usr/local/sbin/vnutri-deploy-release`, owned by root and mode `0755`. Install `infra/vm/deploy-ssh-wrapper.sh` as the forced command for the deploy key. A sudoers rule should permit `vnutri-deploy` to run only `/usr/local/sbin/vnutri-deploy-release` without a password. Add the public key with `restrict,command="/usr/local/sbin/vnutri-deploy-ssh"` in that account's `authorized_keys`.

Install `infra/vm/systemd/vnutri.service`, create the `vnutri` service account and `/opt/vnutri/releases`, and configure the reverse proxy to pass requests for `vnutri.vadimzaripov.ru` to `127.0.0.1:3210`. Preserve existing databases and take a backup before any migration or data import. The deployment script only replaces application release files and the active symlink.

## GitHub Actions

Add the private key for the restricted deploy account as the `production` environment secret `BEGET_DEPLOY_KEY`. The workflow uses the current VPS address and the public hostname. It does not send database credentials or application secrets to GitHub Actions.

## Runtime configuration

Copy `infra/vm/app.env.example` to `/etc/vnutri/app.env`, then set the real PostgreSQL connection and enabled integration credentials on the VPS. Set `AUTH_APP_URL=https://vnutri.vadimzaripov.ru` and `APP_ENV=production`. Never copy synthetic seed data into production or expose test specialist profiles.

The workflow builds without a database connection. Database migrations remain an explicit server-side operation so a release cannot silently modify user data.
