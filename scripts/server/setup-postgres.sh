#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"

DB_NAME="${VNUTRI_DB_NAME:-vnutri}"
DB_USER="${VNUTRI_DB_USER:-vnutri_app}"
DB_MIGRATOR_USER="${VNUTRI_DB_MIGRATOR_USER:-vnutri_migrator}"
DB_PASSWORD="${VNUTRI_DB_PASSWORD:-}"
DB_MIGRATOR_PASSWORD="${VNUTRI_DB_MIGRATOR_PASSWORD:-}"

log() {
  printf '[setup-postgres] %s\n' "$*"
}

die() {
  printf '[setup-postgres] ERROR: %s\n' "$*" >&2
  exit 1
}

[[ "$(id -u)" -eq 0 ]] || die "Run as root via sudo."

if [[ -z "$DB_PASSWORD" ]]; then
  read -rsp "Password for PostgreSQL app role ${DB_USER}: " DB_PASSWORD
  printf '\n'
fi
if [[ -z "$DB_MIGRATOR_PASSWORD" ]]; then
  read -rsp "Password for PostgreSQL migrator role ${DB_MIGRATOR_USER}: " DB_MIGRATOR_PASSWORD
  printf '\n'
fi

[[ -n "$DB_PASSWORD" ]] || die "Database app password cannot be empty."
[[ -n "$DB_MIGRATOR_PASSWORD" ]] || die "Database migrator password cannot be empty."

run_psql() {
  sudo -u postgres psql -v ON_ERROR_STOP=1 "$@"
}

log "Configuring PostgreSQL password encryption"
run_psql -d postgres -c "ALTER SYSTEM SET password_encryption = 'scram-sha-256';"

log "Creating roles/database and safely transferring existing ownership"
run_psql -d postgres \
  -v db_name="$DB_NAME" -v db_user="$DB_USER" -v db_password="$DB_PASSWORD" \
  -v db_migrator="$DB_MIGRATOR_USER" -v db_migrator_password="$DB_MIGRATOR_PASSWORD" \
  -f "$ROOT/scripts/server/postgres-roles-database.sql"
run_psql -d postgres -v db_name="$DB_NAME" -v db_user="$DB_USER" -v db_migrator="$DB_MIGRATOR_USER" \
  -f "$ROOT/scripts/server/postgres-database-owner.sql"
run_psql -d "$DB_NAME" -v db_user="$DB_USER" -v db_migrator="$DB_MIGRATOR_USER" \
  -f "$ROOT/scripts/server/postgres-roles-grants.sql"

CONFIG_FILE="$(sudo -u postgres psql -Atqc 'SHOW config_file;' postgres)"
log "Restricting PostgreSQL listen_addresses in $CONFIG_FILE"
if grep -Eq "^[#[:space:]]*listen_addresses[[:space:]]*=" "$CONFIG_FILE"; then
  sed -i "s/^[#[:space:]]*listen_addresses[[:space:]]*=.*/listen_addresses = 'localhost'/" "$CONFIG_FILE"
else
  printf "\nlisten_addresses = 'localhost'\n" >> "$CONFIG_FILE"
fi

systemctl restart postgresql

log "Checking PostgreSQL listener"
if ss -lntp | awk '$4 ~ /:5432$/ { print $4 }' | grep -Eq '(^|:)(0\.0\.0\.0|\*):5432$|^\[::\]:5432$'; then
  ss -lntp | awk '$4 ~ /:5432$/'
  die "PostgreSQL appears to be listening on a public interface."
fi

log "DSN template: postgresql://${DB_USER}:<password>@127.0.0.1:5432/${DB_NAME}"
log "Done"
