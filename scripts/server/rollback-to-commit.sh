#!/usr/bin/env bash
set -euo pipefail

APP_ROOT="${APP_ROOT:-/opt/vnutri}"
SERVICE_NAME="${SERVICE_NAME:-vnutri}"
TARGET_SHA="${1:-}"

log() {
  printf '[rollback-to-commit] %s\n' "$*"
}

die() {
  printf '[rollback-to-commit] ERROR: %s\n' "$*" >&2
  exit 1
}

[[ "$TARGET_SHA" =~ ^[a-f0-9]{40}$ ]] || die "Usage: scripts/server/rollback-to-commit.sh <40-char-commit-sha>"

TARGET_DIR="${APP_ROOT}/releases/${TARGET_SHA}"
[[ -d "$TARGET_DIR" ]] || die "Release directory does not exist: ${TARGET_DIR}"

log "Switching current symlink to ${TARGET_DIR}"
ln -sfn "$TARGET_DIR" "${APP_ROOT}/current.rollback"
mv -Tf "${APP_ROOT}/current.rollback" "${APP_ROOT}/current"

log "Restarting systemd service ${SERVICE_NAME}"
systemctl restart "$SERVICE_NAME"

for attempt in {1..20}; do
  if curl --fail --silent http://127.0.0.1:3210/api/health >/dev/null; then
    log "Rollback completed: ${TARGET_SHA}"
    exit 0
  fi
  sleep 2
done

die "Healthcheck failed after rollback to ${TARGET_SHA}"
