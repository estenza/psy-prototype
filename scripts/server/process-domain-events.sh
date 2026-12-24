#!/usr/bin/env bash
set -euo pipefail

APP_ENV_FILE="${APP_ENV_FILE:-/etc/vnutri/app.env}"
HEALTH_PORT="${PORT:-3210}"

if [[ -f "$APP_ENV_FILE" ]]; then
  set -a
  # shellcheck disable=SC1090
  source "$APP_ENV_FILE"
  set +a
fi

SECRET="${DOMAIN_EVENTS_WORKER_SECRET:-${CRON_SECRET:-}}"
if [[ -z "$SECRET" ]]; then
  echo "[process-domain-events] DOMAIN_EVENTS_WORKER_SECRET or CRON_SECRET is not configured." >&2
  exit 1
fi

curl --fail --show-error --silent -X POST \
  -H "x-domain-events-secret: ${SECRET}" \
  "http://127.0.0.1:${HEALTH_PORT}/api/domain-events/process" >/dev/null
