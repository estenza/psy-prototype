#!/usr/bin/env bash

set -euo pipefail

APP_ROOT="${APP_ROOT:-/opt/vnutri}"
SERVICE_NAME="${SERVICE_NAME:-vnutri}"
RELEASE_COMMAND="${1:-}"

if [[ ! "$RELEASE_COMMAND" =~ ^release\ ([a-f0-9]{40})$ ]]; then
  echo "Expected release command with a 40-character commit id." >&2
  exit 2
fi
RELEASE_ID="${BASH_REMATCH[1]}"

RELEASES_DIR="$APP_ROOT/releases"
RELEASE_DIR="$RELEASES_DIR/$RELEASE_ID"
PREVIOUS_RELEASE="$(readlink "$APP_ROOT/current" 2>/dev/null || true)"

install -d -o vnutri -g vnutri -m 0755 "$RELEASES_DIR"
if [[ ! -d "$RELEASE_DIR" ]]; then
  TEMP_DIR="$RELEASES_DIR/.${RELEASE_ID}.tmp"
  rm -rf -- "$TEMP_DIR"
  install -d -o vnutri -g vnutri -m 0755 "$TEMP_DIR"
  tar -xzf - -C "$TEMP_DIR" --no-same-owner
  test -f "$TEMP_DIR/server.js" || { echo "Release has no standalone server.js" >&2; exit 1; }
  test -d "$TEMP_DIR/.next/static" || { echo "Release has no static assets" >&2; exit 1; }
  chown -R vnutri:vnutri "$TEMP_DIR"
  mv "$TEMP_DIR" "$RELEASE_DIR"
fi
ln -sfn "$RELEASE_DIR" "$APP_ROOT/current.next"
mv -Tf "$APP_ROOT/current.next" "$APP_ROOT/current"
systemctl restart "$SERVICE_NAME"
for attempt in {1..20}; do
  if curl --fail --silent http://127.0.0.1:3210/api/health >/dev/null; then
    echo "Deployed $RELEASE_ID"
    exit 0
  fi
  sleep 2
done
if [[ -n "$PREVIOUS_RELEASE" && -d "$PREVIOUS_RELEASE" ]]; then
  ln -sfn "$PREVIOUS_RELEASE" "$APP_ROOT/current.rollback"
  mv -Tf "$APP_ROOT/current.rollback" "$APP_ROOT/current"
  systemctl restart "$SERVICE_NAME"
fi
echo "Application health check failed after deployment." >&2
exit 1
