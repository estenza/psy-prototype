#!/usr/bin/env bash
set -euo pipefail
umask 0077

BACKUP_ENV_FILE="${BACKUP_ENV_FILE:-/etc/vnutri/backup.env}"
APP_ENV_FILE="${APP_ENV_FILE:-/etc/vnutri/app.env}"
LOG_FILE="${LOG_FILE:-/var/log/vnutri/restore-check.log}"
POSTGRES_OS_USER="${POSTGRES_OS_USER:-postgres}"
TEST_DB="${TEST_DB:-vnutri_restore_test}"
KEEP_DB="false"
mkdir -p "$(dirname "$LOG_FILE")"

run_postgres() {
  if [[ "$(id -un)" == "$POSTGRES_OS_USER" ]]; then
    "$@"
  else
    sudo -u "$POSTGRES_OS_USER" "$@"
  fi
}

log() {
  printf '[test-restore-postgres] %s\n' "$*" | tee -a "$LOG_FILE"
}

die() {
  printf '[test-restore-postgres] ERROR: %s\n' "$*" | tee -a "$LOG_FILE" >&2
  exit 1
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --keep-db)
      KEEP_DB="true"
      shift
      ;;
    -h|--help)
      echo "Usage: scripts/server/test-restore-postgres.sh [--keep-db]"
      exit 0
      ;;
    *)
      die "Unknown argument: $1"
      ;;
  esac
done

[[ -f "$APP_ENV_FILE" ]] || die "Missing app env file: $APP_ENV_FILE"

if [[ -f "$BACKUP_ENV_FILE" ]]; then
  set -a
  # shellcheck disable=SC1090
  source "$BACKUP_ENV_FILE"
  set +a
fi
set -a
# This file is read only to protect the live database name. No app credentials are used.
# shellcheck disable=SC1090
source "$APP_ENV_FILE"
set +a

[[ "$TEST_DB" =~ ^[a-zA-Z0-9_]+_restore_test$ ]] || die "TEST_DB must end in _restore_test. Refusing destructive operation."
PRODUCTION_DB_NAME="${VNUTRI_DB_NAME:-}"
PROTECTED_DB_NAMES=()
if [[ -n "$PRODUCTION_DB_NAME" ]]; then PROTECTED_DB_NAMES+=("$PRODUCTION_DB_NAME"); fi
if [[ -n "${AUTH_DATABASE_URL:-}" ]]; then
  URL_DB_NAME="$(node -e 'try { const u = new URL(process.argv[1]); process.stdout.write(decodeURIComponent(u.pathname.replace(/^\//, ""))); } catch { process.exit(2); }' "$AUTH_DATABASE_URL")" \
    || die "AUTH_DATABASE_URL is not a valid PostgreSQL URL."
  PROTECTED_DB_NAMES+=("$URL_DB_NAME")
fi
[[ ${#PROTECTED_DB_NAMES[@]} -gt 0 ]] || die "Set VNUTRI_DB_NAME or AUTH_DATABASE_URL in app.env to protect the production database."
for protected_database in "${PROTECTED_DB_NAMES[@]}"; do
  [[ "$TEST_DB" != "$protected_database" ]] || die "TEST_DB matches the production database. Refusing to drop it."
done

LOCAL_DIR="${VNUTRI_BACKUP_LOCAL_DIR:-/var/backups/vnutri/postgres}"
[[ -d "$LOCAL_DIR" ]] || die "Local backup directory does not exist: $LOCAL_DIR"
LOCAL_DUMPS=()
while IFS= read -r backup_file; do
  [[ -n "$backup_file" ]] && LOCAL_DUMPS+=("$backup_file")
done < <(find "$LOCAL_DIR" -maxdepth 1 -type f -name 'vnutri-*.dump' -print | LC_ALL=C sort)
[[ ${#LOCAL_DUMPS[@]} -gt 0 ]] || die "No local PostgreSQL backups found in $LOCAL_DIR"
LOCAL_DUMP="${LOCAL_DUMPS[$((${#LOCAL_DUMPS[@]} - 1))]}"

WORK_DIR="$(mktemp -d "${VNUTRI_RESTORE_TMP_ROOT:-/var/tmp}/vnutri-restore.XXXXXX")"
chown "$POSTGRES_OS_USER" "$WORK_DIR"
chmod 0700 "$WORK_DIR"
trap 'rm -rf "$WORK_DIR"' EXIT

local_dump="${WORK_DIR}/$(basename "$LOCAL_DUMP")"
log "Testing local backup $(basename "$LOCAL_DUMP")"
cp "$LOCAL_DUMP" "$local_dump"
chown "$POSTGRES_OS_USER" "$local_dump"
chmod 0600 "$local_dump"
run_postgres pg_restore --list "$local_dump" >/dev/null || die "Backup archive is not readable by PostgreSQL tools."

log "Recreating test database ${TEST_DB}"
run_postgres dropdb --if-exists "$TEST_DB"
run_postgres createdb "$TEST_DB"

log "Restoring backup into ${TEST_DB}"
run_postgres pg_restore --no-owner --no-acl --dbname "$TEST_DB" "$local_dump"

PUBLIC_TABLE_COUNT="$(run_postgres psql -Atqc "SELECT COUNT(*) FROM pg_tables WHERE schemaname = 'public';" -d "$TEST_DB")"
if [[ "$PUBLIC_TABLE_COUNT" == "0" ]]; then
  log "Restored database has no public tables yet; schema migrations have not been applied"
else
  log "Checking restored tables"
print_table_count() {
  local table_name="$1"
  local exists
  exists="$(run_postgres psql -Atqc "SELECT to_regclass('public.${table_name}') IS NOT NULL;" -d "$TEST_DB")"

  if [[ "$exists" == "t" ]]; then
    local row_count
    row_count="$(run_postgres psql -Atqc "SELECT COUNT(*) FROM public.${table_name};" -d "$TEST_DB")"
    log "${table_name}=${row_count}"
  else
    die "Required table ${table_name} is missing from the restored database."
  fi
}

print_table_count users
print_table_count posts
print_table_count post_comments
print_table_count specialist_applications
fi

if [[ "$KEEP_DB" != "true" ]]; then
  log "Dropping test database ${TEST_DB}"
  run_postgres dropdb "$TEST_DB"
else
  log "Keeping test database ${TEST_DB}"
fi

log "Restore check completed"
