#!/usr/bin/env bash
# Builds two throwaway Postgres databases and runs the security tests on both:
#   fresh    supabase/schema.sql on an empty database (a new install)
#   upgrade  the schema on main, then supabase/pre-production-hardening.sql
#            (the path the live project will take)
# It also checks both end up with identical policies and functions.
# Needs a local Postgres 15+ you can reach as the "postgres" user (PGHOST).
# Never run it against a real Supabase project.
set -euo pipefail
cd "$(dirname "$0")/../.."
export PGHOST="${PGHOST:-/var/lib/postgresql}"
BASE="${UPGRADE_FROM:-origin/main}"
P="psql -U postgres -q -v ON_ERROR_STOP=1"
fresh=jacb_test_fresh; upgrade=jacb_test_upgrade
for db in $fresh $upgrade; do
  $P -d postgres -c "drop database if exists $db" -c "create database $db" >/dev/null
  $P -d $db -f tests/db/stub.sql >/dev/null
done
$P -d $fresh -f supabase/schema.sql 2>&1 | grep -v NOTICE || true
git show "$BASE:supabase/schema.sql" | $P -d $upgrade 2>&1 | grep -v NOTICE || true
$P -d $upgrade -f supabase/pre-production-hardening.sql 2>&1 | grep -v NOTICE || true
# Running it twice must be harmless.
$P -d $upgrade -f supabase/pre-production-hardening.sql 2>&1 | grep -v NOTICE || true

dump() {
  $P -d "$1" -tA -c "select schemaname||'.'||tablename||' '||policyname||' '||cmd||' '||coalesce(qual,'')||' '||coalesce(with_check,'') from pg_policies order by 1" \
                 -c "select p.proname||' '||md5(pg_get_functiondef(p.oid)) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prokind='f' order by 1" \
                 -c "select conrelid::regclass||' '||conname||' '||pg_get_constraintdef(oid) from pg_constraint where connamespace='public'::regnamespace order by 1"
}
if diff <(dump $fresh) <(dump $upgrade) >/dev/null; then echo "PASS fresh install and upgrade have identical policies, functions and constraints"
else echo "FAIL fresh install and upgrade differ:"; diff <(dump $fresh) <(dump $upgrade) | head -40; exit 1; fi

status=0
echo "== fresh install";  python3 tests/db/test_security.py $fresh   | grep -E "^FAIL|FAILURES" || status=1
echo "== upgrade";        python3 tests/db/test_security.py $upgrade | grep -E "^FAIL|FAILURES" || status=1
exit $status
