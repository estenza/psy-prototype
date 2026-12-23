# Production deployment

Production runs on the Beget VPS at `https://vnutri.vadimzaripov.ru`. GitHub Actions runs lint, TypeScript, behavioral/integration tests and a standalone build. The release archive contains static assets, the explicit PostgreSQL migration CLI and SQL migrations. Pull requests do not deploy.

The web service reads `/etc/vnutri/app.env`. PostgreSQL migration credentials are in root-only `/etc/vnutri/migration.env` and are never loaded by the web service. Apply migrations explicitly before restarting a release that requires a new schema.

Releases live under `/opt/vnutri/releases`, with `/opt/vnutri/current` as the active symlink. After a successful local health check, the deploy script records the exact prior target for one external-health rollback. The restricted SSH wrapper accepts only `release <40 lowercase-hex commit>` and `rollback`.

Administrative access remains in the same application instance and requires the configured hostname, an allowlisted email, moderator role, valid session and `ADMIN_ACCESS_KEY`. Yandex OAuth remains disabled in production unless explicitly enabled after separate provider-configuration review.

See [Beget production runbook](beget-production-runbook.md) for PostgreSQL roles, backups, systemd timers, SMTP and bootstrap procedures.
