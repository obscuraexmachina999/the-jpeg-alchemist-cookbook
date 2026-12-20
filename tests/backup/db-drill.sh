#!/usr/bin/env bash
# Restore drill for the database backup procedure, on throwaway local
# databases (never a real project):
#   1. build a source database (Supabase stub + schema.sql) and fill it by
#      running the security tests against it;
#   2. dump it with pg_dump, encrypt the dump with tools/backup, delete the
#      plain dump, and check the encrypted file holds no readable data;
#   3. check a tampered copy is refused;
#   4. decrypt, restore into an empty database, and compare every table's row
#      count and content checksum, plus policies and functions.
# Needs Postgres client and server of the same major version (17, as live):
# PGHOST/PGPORT and pg_dump/psql on PATH, like tests/db/run.sh.
set -euo pipefail
cd "$(dirname "$0")/../.."
export PGHOST="${PGHOST:-/var/lib/postgresql}"
P="psql -U postgres -q -v ON_ERROR_STOP=1"
server=$($P -d postgres -tAc "show server_version_num" | cut -c1-2)
client=$(pg_dump --version | grep -o '[0-9]\+' | head -1)
[ "$client" -ge "$server" ] || { echo "FAIL pg_dump $client is older than the server ($server)"; exit 1; }
echo "PASS pg_dump $client for server $server"
src=jacb_drill_src; dst=jacb_drill_dst
for db in $src $dst; do $P -d postgres -c "drop database if exists $db" -c "create database $db" >/dev/null; done
$P -d $src -f tests/db/stub.sql >/dev/null
$P -d $src -f supabase/schema.sql 2>&1 | grep -v NOTICE || true
python3 tests/db/test_security.py $src >/dev/null || true      # just to fill it with realistic rows
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
export JACB_BACKUP_PASSPHRASE="drill passphrase $(date +%s)-$RANDOM"
pg_dump -U postgres -d $src --no-owner -f "$TMP/dump.sql"
node tools/backup/jacb-backup.mjs encrypt-file --in "$TMP/dump.sql" --out "$TMP/dump.sql.enc" >/dev/null
rm "$TMP/dump.sql"
( cd "$TMP" && sha256sum dump.sql.enc > SHA256SUMS )
if grep -aq "Sunrise\|alice\|CREATE TABLE" "$TMP/dump.sql.enc"; then echo "FAIL the encrypted dump contains readable data"; exit 1; fi
echo "PASS the encrypted dump contains no readable data"
cp "$TMP/dump.sql.enc" "$TMP/tampered.enc"; printf '\x00' | dd of="$TMP/tampered.enc" bs=1 seek=100 conv=notrunc 2>/dev/null
if node tools/backup/jacb-backup.mjs decrypt-file --in "$TMP/tampered.enc" --out "$TMP/t.sql" 2>/dev/null; then echo "FAIL a tampered backup was accepted"; exit 1; fi
echo "PASS a tampered backup is refused"
( cd "$TMP" && sha256sum -c --quiet SHA256SUMS ) && echo "PASS checksum of the encrypted dump verified"
node tools/backup/jacb-backup.mjs decrypt-file --in "$TMP/dump.sql.enc" --out "$TMP/restore.sql"
$P -d $dst -f "$TMP/restore.sql" >/dev/null 2>&1 || { echo "FAIL restore"; $P -d $dst -f "$TMP/restore.sql" 2>&1 | grep -i error | head; exit 1; }
echo "PASS restored into an empty database"
fingerprint() {
  $P -d "$1" -tA -c "
    select string_agg(format('%s.%s rows=%s', n.nspname, c.relname,
      (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from %I.%I', n.nspname, c.relname), false, true, '')))[1]::text), E'\n' order by n.nspname, c.relname)
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where c.relkind = 'r' and n.nspname in ('public','auth','storage')" \
    -c "select string_agg(format('%s.%s md5=%s', n.nspname, c.relname,
      (xpath('/row/m/text()', query_to_xml(format('select md5(coalesce(string_agg(t::text, %L order by t::text), %L)) as m from %I.%I t', '|', '', n.nspname, c.relname), false, true, '')))[1]::text), E'\n' order by n.nspname, c.relname)
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where c.relkind = 'r' and n.nspname in ('public','auth','storage')" \
    -c "select count(*) || ' policies' from pg_policies" \
    -c "select string_agg(p.proname || ' ' || md5(pg_get_functiondef(p.oid)), E'\n' order by p.proname || ' ' || md5(pg_get_functiondef(p.oid))) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prokind = 'f'"
}
fingerprint $src > "$TMP/a"; fingerprint $dst > "$TMP/b"
rows=$(grep -c "rows=" "$TMP/a"); total=$(grep -o "rows=[0-9]*" "$TMP/a" | cut -d= -f2 | paste -sd+ | bc)
if diff -q "$TMP/a" "$TMP/b" >/dev/null; then echo "PASS every table's rows and content match after restore ($rows tables, $total rows), with identical policies and functions"
else echo "FAIL restored database differs"; diff "$TMP/a" "$TMP/b" | head -20; exit 1; fi
for db in $src $dst; do $P -d postgres -c "drop database $db" >/dev/null; done
echo "ALL PASSED"
