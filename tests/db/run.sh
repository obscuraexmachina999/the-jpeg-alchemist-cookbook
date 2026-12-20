#!/usr/bin/env bash
# Builds two throwaway Postgres databases and runs the security tests on both:
#   fresh    supabase/schema.sql on an empty database (a new install)
#   upgrade  the schema on main, then every file in supabase/migrations/ in
#            order, applied twice
#   rollout  the schema on main, then the migrations in the documented
#            rollout order (ROLLOUT below: migration 202612220001 goes before
#            202612210002, because the new functions need it before the
#            bucket goes private)
# It also checks both end up with identical policies and functions.
# Needs a local Postgres 15+ you can reach as the "postgres" user (PGHOST).
# Never run it against a real Supabase project.
set -euo pipefail
cd "$(dirname "$0")/../.."
export PGHOST="${PGHOST:-/var/lib/postgresql}"
BASE="${UPGRADE_FROM:-origin/main}"
P="psql -U postgres -q -v ON_ERROR_STOP=1"
fresh=jacb_test_fresh; upgrade=jacb_test_upgrade; rollout=jacb_test_rollout
# Keep in step with docs/STAGING-DEPLOYMENT.md and supabase/migrations/README.md.
ROLLOUT="202612180001 202612190001 202612210001 202612220001 202612210002"
for db in $fresh $upgrade $rollout; do
  $P -d postgres -c "drop database if exists $db" -c "create database $db" >/dev/null
  $P -d $db -f tests/db/stub.sql >/dev/null
done
$P -d $fresh -f supabase/schema.sql 2>&1 | grep -v NOTICE || true
git show "$BASE:supabase/schema.sql" | $P -d $upgrade 2>&1 | grep -v NOTICE || true
# Running the migrations twice must be harmless.
for pass in 1 2; do
  for m in supabase/migrations/*.sql; do $P -d $upgrade -f "$m" 2>&1 | grep -v NOTICE || true; done
done

git show "$BASE:supabase/schema.sql" | $P -d $rollout 2>&1 | grep -v NOTICE || true
for v in $ROLLOUT; do $P -d $rollout -f supabase/migrations/${v}_*.sql 2>&1 | grep -v NOTICE || true; done
[ "$(echo $ROLLOUT | wc -w)" = "$(ls supabase/migrations/*.sql | wc -l)" ] || { echo "FAIL ROLLOUT in tests/db/run.sh doesn't list every migration"; exit 1; }

# schema.sql must carry an exact copy of every migration.
for m in supabase/migrations/*.sql; do
  python3 - "$m" <<'PY' || { echo "FAIL schema.sql is missing an exact copy of $m"; exit 1; }
import sys; m = open(sys.argv[1]).read().rstrip("\n"); sys.exit(0 if m in open("supabase/schema.sql").read() else 1)
PY
done
echo "PASS schema.sql contains an exact copy of every migration"

dump() {
  $P -d "$1" -tA -c "select schemaname||'.'||tablename||' '||policyname||' '||cmd||' '||coalesce(qual,'')||' '||coalesce(with_check,'') from pg_policies order by 1" \
                 -c "select p.proname||' '||md5(pg_get_functiondef(p.oid)) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prokind='f' order by 1" \
                 -c "select conrelid::regclass||' '||conname||' '||pg_get_constraintdef(oid) from pg_constraint where connamespace='public'::regnamespace order by 1"
}
if diff <(dump $fresh) <(dump $upgrade) >/dev/null; then echo "PASS fresh install and upgrade have identical policies, functions and constraints"
else echo "FAIL fresh install and upgrade differ:"; diff <(dump $fresh) <(dump $upgrade) | head -40; exit 1; fi
if diff <(dump $fresh) <(dump $rollout) >/dev/null; then echo "PASS the rollout order ends identical to a fresh install"
else echo "FAIL rollout order differs:"; diff <(dump $fresh) <(dump $rollout) | head -40; exit 1; fi

status=0
echo "== fresh install";  python3 tests/db/test_security.py $fresh   | grep -E "^FAIL|FAILURES" || status=1
echo "== upgrade";        python3 tests/db/test_security.py $upgrade | grep -E "^FAIL|FAILURES" || status=1
echo "== rollout order";  python3 tests/db/test_security.py $rollout | grep -E "^FAIL|FAILURES" || status=1
exit $status
