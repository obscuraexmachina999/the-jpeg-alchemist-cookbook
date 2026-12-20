#!/usr/bin/env bash
# Encrypted logical backup of a Supabase database (roles, schema, data), as in
# Supabase's backup guide, using the Supabase CLI (which needs Docker).
#
#   read -rs JACB_BACKUP_PASSPHRASE; export JACB_BACKUP_PASSPHRASE
#   tools/backup/db-backup.sh <new folder> <project ref> --linked
#   tools/backup/db-backup.sh <new folder> <project ref> --db-url "postgresql://…"   (session pooler URL)
#
# Writes roles.sql.enc, schema.sql.enc, data.sql.enc, SHA256SUMS and SUMMARY.txt.
# Plain-text dumps only ever exist in a private temporary folder that's
# removed when the script ends. Delete backups within 30 days (Privacy Policy).
set -euo pipefail
umask 077
cd "$(dirname "$0")/../.."
OUT="${1:?usage: db-backup.sh <new folder> <project ref> --linked | --db-url <url>}"; REF="${2:?project ref}"; shift 2
[[ "$REF" =~ ^[a-z0-9]{20}$ ]] || { echo "Not a project ref: $REF"; exit 2; }
[ $# -ge 1 ] || { echo "Say where to dump from: --linked or --db-url <url>"; exit 2; }
if [ "$1" = "--linked" ] && [ -f supabase/.temp/project-ref ] && [ "$(cat supabase/.temp/project-ref)" != "$REF" ]; then
  echo "The linked project is $(cat supabase/.temp/project-ref), not $REF: run supabase link first."; exit 2; fi
if [ "$1" = "--db-url" ] && [[ "${2:-}" != *"$REF"* ]]; then echo "The database URL doesn't mention $REF: refusing."; exit 2; fi
[ ! -e "$OUT" ] || { echo "$OUT already exists"; exit 2; }
: "${JACB_BACKUP_PASSPHRASE:?set JACB_BACKUP_PASSPHRASE first (read -rs JACB_BACKUP_PASSPHRASE; export JACB_BACKUP_PASSPHRASE)}"
command -v supabase >/dev/null || { echo "The Supabase CLI is needed (and Docker)."; exit 2; }
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
supabase db dump "$@" --role-only -f "$TMP/roles.sql"
supabase db dump "$@" -f "$TMP/schema.sql"
supabase db dump "$@" --data-only --use-copy -f "$TMP/data.sql"
mkdir -p "$OUT"
for f in roles schema data; do
  node tools/backup/jacb-backup.mjs encrypt-file --in "$TMP/$f.sql" --out "$OUT/$f.sql.enc" >/dev/null
done
( cd "$OUT" && sha256sum roles.sql.enc schema.sql.enc data.sql.enc > SHA256SUMS )
printf 'JACB database backup\ncreated: %s\nproject: %s\nfiles: roles.sql.enc schema.sql.enc data.sql.enc\nEncrypted with AES-256-GCM (scrypt key). Delete this backup within 30 days (Privacy Policy).\n' \
  "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$REF" > "$OUT/SUMMARY.txt"
echo "Encrypted database backup written to $OUT"
