#!/usr/bin/env bash

set -euo pipefail

APP_ROOT="${APP_ROOT:-/opt/vnutri}"
SERVICE_NAME="${SERVICE_NAME:-vnutri}"
KEEP_RELEASES="${KEEP_RELEASES:-5}"
RELEASE_COMMAND="${1:-}"

RELEASES_DIR="$APP_ROOT/releases"
PREVIOUS_RELEASE="$(readlink "$APP_ROOT/current" 2>/dev/null || true)"
PREVIOUS_RELEASE_FILE="$APP_ROOT/previous-release"

rollback_to_target() {
  local target_release="$1"
  local reason="$2"
  if [[ -n "$target_release" && -d "$target_release" ]]; then
    echo "$reason Rolling back to $target_release." >&2
    ln -sfn "$target_release" "$APP_ROOT/current.rollback"
    mv -Tf "$APP_ROOT/current.rollback" "$APP_ROOT/current"
    systemctl restart "$SERVICE_NAME" || true
    for rollback_attempt in {1..20}; do
      if curl --fail --silent http://127.0.0.1:3210/api/health >/dev/null; then
        echo "Release restored: $target_release" >&2
        return 0
      fi
      sleep 2
    done
    echo "Restored release did not become healthy." >&2
  else
    echo "$reason No target release is available for rollback." >&2
  fi
  return 1
}

if [[ "$RELEASE_COMMAND" == "rollback" ]]; then
  [[ -f "$PREVIOUS_RELEASE_FILE" ]] || { echo "No saved previous release. Nothing to roll back." >&2; exit 2; }
  TARGET_RELEASE="$(cat "$PREVIOUS_RELEASE_FILE")"
  case "$TARGET_RELEASE" in
    "$RELEASES_DIR"/*) ;;
    *) echo "Saved rollback target is outside releases directory." >&2; exit 2 ;;
  esac
  [[ -n "$PREVIOUS_RELEASE" && "$TARGET_RELEASE" != "$PREVIOUS_RELEASE" ]] || { echo "Saved rollback target is not different from current release." >&2; exit 2; }
  if rollback_to_target "$TARGET_RELEASE" "External rollback requested."; then
    rm -f "$PREVIOUS_RELEASE_FILE"
    exit 0
  fi
  exit 1
fi

if [[ ! "$RELEASE_COMMAND" =~ ^release\ ([a-f0-9]{40})$ ]]; then
  echo "Expected 'release <40-char-sha>' or 'rollback'." >&2
  exit 2
fi
RELEASE_ID="${BASH_REMATCH[1]}"
RELEASE_DIR="$RELEASES_DIR/$RELEASE_ID"

rollback_release() {
  if rollback_to_target "$PREVIOUS_RELEASE" "$1"; then
    rm -f "$PREVIOUS_RELEASE_FILE"
    return 0
  fi
  return 1
}

install -d -o vnutri -g vnutri -m 0755 "$RELEASES_DIR"
if [[ ! -d "$RELEASE_DIR" ]]; then
  TEMP_DIR="$RELEASES_DIR/.${RELEASE_ID}.tmp"
  rm -rf -- "$TEMP_DIR"
  install -d -o vnutri -g vnutri -m 0755 "$TEMP_DIR"
  runuser -u vnutri -- tar -xzf - -C "$TEMP_DIR" --no-same-owner --no-same-permissions
  test -f "$TEMP_DIR/server.js" || { echo "Release has no standalone server.js" >&2; exit 1; }
  test -d "$TEMP_DIR/.next/static" || { echo "Release has no static assets" >&2; exit 1; }
  mv "$TEMP_DIR" "$RELEASE_DIR"
fi
ln -sfn "$RELEASE_DIR" "$APP_ROOT/current.next"
mv -Tf "$APP_ROOT/current.next" "$APP_ROOT/current"
if ! systemctl restart "$SERVICE_NAME"; then
  rollback_release "Service restart failed." || true
  exit 1
fi
for attempt in {1..20}; do
  if curl --fail --silent http://127.0.0.1:3210/api/health >/dev/null; then
    mapfile -t OLD_RELEASES < <(ls -1dt "$RELEASES_DIR"/* 2>/dev/null | tail -n +"$((KEEP_RELEASES + 1))" || true)
    for old_release in "${OLD_RELEASES[@]}"; do
      if [[ "$old_release" != "$RELEASE_DIR" && "$old_release" != "$PREVIOUS_RELEASE" ]]; then
        rm -rf -- "$old_release"
      fi
    done
    if [[ -n "$PREVIOUS_RELEASE" && -d "$PREVIOUS_RELEASE" && "$PREVIOUS_RELEASE" != "$RELEASE_DIR" ]]; then
      printf '%s\n' "$PREVIOUS_RELEASE" > "$PREVIOUS_RELEASE_FILE.tmp"
      chmod 0644 "$PREVIOUS_RELEASE_FILE.tmp"
      mv -f "$PREVIOUS_RELEASE_FILE.tmp" "$PREVIOUS_RELEASE_FILE"
    else
      rm -f "$PREVIOUS_RELEASE_FILE"
    fi
    echo "Deployed $RELEASE_ID"
    exit 0
  fi
  sleep 2
done
rollback_release "Application health check failed after deployment." || true
exit 1
