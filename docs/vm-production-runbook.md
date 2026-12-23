# Beget VPS runbook

## Runtime

- Application service: `vnutri.service`
- Runtime account: `vnutri`
- Deploy account: `vnutri-deploy`, key restricted to the deployment wrapper
- Active release: `/opt/vnutri/current`
- Runtime environment: `/etc/vnutri/app.env`
- Local application port: `127.0.0.1:3210`
- Public site: `https://vnutri.vadimzaripov.ru`

Database credentials and external integration keys belong in the server environment file, not GitHub Actions. Keep the existing database and user records. Back up before any migration or import. Do not copy synthetic records into the live catalog.

## Release

Push a tested commit to `main`. GitHub Actions runs lint, TypeScript, integration tests and a standalone build, then sends the release archive over SSH. The deployment script creates a versioned release directory, switches `/opt/vnutri/current`, restarts systemd and checks `/api/health` locally.

To roll back, change `/opt/vnutri/current` to a previous directory in `/opt/vnutri/releases` and restart `vnutri.service`. Release deployment does not modify the database.

## Useful checks

```bash
systemctl status vnutri.service
journalctl -u vnutri.service -n 100 --no-pager
curl -fsS http://127.0.0.1:3210/api/health
```

Keep the reverse proxy TLS configuration and domain routing on the VPS. Deployments must preserve product access controls and must not seed synthetic profile data into the live catalog.
