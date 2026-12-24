#!/usr/bin/env bash
set -euo pipefail
umask 0077

APP_ENV_FILE="${APP_ENV_FILE:-/etc/vnutri/app.env}"
BACKUP_ENV_FILE="${BACKUP_ENV_FILE:-/etc/vnutri/backup.env}"
LOG_FILE="${LOG_FILE:-/var/log/vnutri/backup-postgres.log}"

log() {
  printf '[backup-postgres] %s\n' "$*" | tee -a "$LOG_FILE"
}

die() {
  printf '[backup-postgres] ERROR: %s\n' "$*" | tee -a "$LOG_FILE" >&2
  exit 1
}

[[ -f "$APP_ENV_FILE" ]] || die "Missing env file: $APP_ENV_FILE"

set -a
# shellcheck disable=SC1090
source "$APP_ENV_FILE"
if [[ -f "$BACKUP_ENV_FILE" ]]; then
  # shellcheck disable=SC1090
  source "$BACKUP_ENV_FILE"
fi
set +a

[[ -n "${AUTH_DATABASE_URL:-}" ]] || die "AUTH_DATABASE_URL is required."
[[ -d "$(dirname "$LOG_FILE")" ]] || mkdir -p "$(dirname "$LOG_FILE")"

LOCAL_DIR="${VNUTRI_BACKUP_LOCAL_DIR:-/var/backups/vnutri/postgres}"
PREFIX="${VNUTRI_BACKUP_PREFIX:-postgres}"
RETENTION_COUNT="${VNUTRI_BACKUP_RETENTION_COUNT:-7}"
[[ "$RETENTION_COUNT" =~ ^[1-9][0-9]*$ ]] || die "VNUTRI_BACKUP_RETENTION_COUNT must be a positive integer."
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
FILENAME="vnutri-${TIMESTAMP}.dump"
TMP_FILE="${LOCAL_DIR}/.${FILENAME}.tmp"
FINAL_FILE="${LOCAL_DIR}/${FILENAME}"

mkdir -p "$LOCAL_DIR" "$(dirname "$LOG_FILE")"
chmod 0700 "$LOCAL_DIR"
trap 'rm -f "$TMP_FILE"' EXIT

log "Creating PostgreSQL custom dump"
pg_dump -Fc "$AUTH_DATABASE_URL" -f "$TMP_FILE"
pg_restore --list "$TMP_FILE" >/dev/null
chmod 0600 "$TMP_FILE"
mv "$TMP_FILE" "$FINAL_FILE"

log "Pruning local dumps, keeping latest ${RETENTION_COUNT}"
shopt -s nullglob
LOCAL_DUMPS=()
while IFS= read -r backup_file; do
  [[ -n "$backup_file" ]] && LOCAL_DUMPS+=("$backup_file")
done < <(printf '%s\n' "$LOCAL_DIR"/vnutri-*.dump | LC_ALL=C sort)
for ((index = 0; index < ${#LOCAL_DUMPS[@]} - RETENTION_COUNT; index += 1)); do
  [[ -f "${LOCAL_DUMPS[$index]}" ]] && rm -f -- "${LOCAL_DUMPS[$index]}"
done

S3_SETTINGS_COUNT=0
for setting in "${AWS_ACCESS_KEY_ID:-}" "${AWS_SECRET_ACCESS_KEY:-}" "${AWS_DEFAULT_REGION:-}" "${S3_ENDPOINT_URL:-}" "${VNUTRI_BACKUP_BUCKET:-}"; do
  [[ -z "$setting" ]] || S3_SETTINGS_COUNT=$((S3_SETTINGS_COUNT + 1))
done
if [[ "$S3_SETTINGS_COUNT" -eq 5 ]]; then
  log "Uploading dump to configured external S3-compatible storage"
  aws --endpoint-url "$S3_ENDPOINT_URL" s3 cp \
    "$FINAL_FILE" "s3://${VNUTRI_BACKUP_BUCKET}/${PREFIX}/${FILENAME}" \
    >/dev/null
elif [[ "$S3_SETTINGS_COUNT" -eq 0 ]]; then
  log "External storage is not configured; keeping local backup only"
else
  die "External S3 storage settings are incomplete. Local backup was created and rotated successfully."
fi

log "Backup completed: ${FILENAME}"
