#!/usr/bin/env bash
# Restores an encrypted database backup (from db-backup.sh) into a Postgres
# database, following Supabase's restore guide. For the restore drill on
# STAGING, using staging's own backup. Refuses to restore a production backup
# anywhere but production, and refuses production unless explicitly allowed.
#
#   read -rs JACB_BACKUP_PASSPHRASE; export JACB_BACKUP_PASSPHRASE
#   tools/backup/db-restore.sh <backup folder> <target project ref | local> "postgresql://…"
set -euo pipefail
umask 077
cd "$(dirname "$0")/../.."
IN="${1:?usage: db-restore.sh <backup folder> <target ref|local> <db url>}"; TARGET="${2:?target ref}"; URL="${3:?db url}"
PROD=fhmbhxqaiqarkytpuxgt
: "${JACB_BACKUP_PASSPHRASE:?set JACB_BACKUP_PASSPHRASE first}"
( cd "$IN" && sha256sum -c --quiet SHA256SUMS ) || { echo "Checksums don't match: not restoring."; exit 1; }
SRC="$(sed -n 's/^project: //p' "$IN/SUMMARY.txt")"
if [ "$SRC" = "$PROD" ] && [ "$TARGET" != "$PROD" ]; then echo "Refusing: production data never goes into staging or anywhere else."; exit 2; fi
if [ "$TARGET" = "$PROD" ] && [ "${JACB_ALLOW_PRODUCTION_RESTORE:-}" != "restore-production-db" ]; then
  echo "Restoring into production also needs JACB_ALLOW_PRODUCTION_RESTORE=restore-production-db"; exit 2; fi
case "$URL" in *"$PROD"*) [ "$TARGET" = "$PROD" ] || { echo "The URL is the production database but the target isn't: refusing."; exit 2; };; esac
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
for f in roles schema data; do
  node tools/backup/jacb-backup.mjs decrypt-file --in "$IN/$f.sql.enc" --out "$TMP/$f.sql"
done
psql --single-transaction --variable ON_ERROR_STOP=1 --file "$TMP/roles.sql" --file "$TMP/schema.sql" \
  --command 'SET session_replication_role = replica' --file "$TMP/data.sql" --dbname "$URL"
echo "Restored $IN into $TARGET"
