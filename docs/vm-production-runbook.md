# Beget VPS runbook

- Production hostname `vnutri.vadimzaripov.ru`
- Runtime account `vnutri`
- Restricted deploy account `vnutri-deploy`
- Releases `/opt/vnutri/releases/<commit>` and active link `/opt/vnutri/current`
- Runtime config `/etc/vnutri/app.env`; migration credentials are isolated in root-only `/etc/vnutri/migration.env`
- Application and notification worker share the same app instance and database

Use the detailed [Beget production runbook](beget-production-runbook.md) for role setup, owner bootstrap, OAuth disablement, backups, rollback, SMTP and host-key verification. Keep existing databases and user records. Back up before schema changes. Production restore checks are restricted to a separately named `_restore_test` database.

The production workflow builds a standalone release and explicitly includes migration scripts and SQL files. A push to `main` deploys through the restricted SSH wrapper. Pull request workflows run checks and do not deploy.
