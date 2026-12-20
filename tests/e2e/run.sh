#!/usr/bin/env bash
# Serves the site locally and runs every browser test (desktop and phone sizes).
# Needs Node and Playwright with Chromium. Screenshots go to $SHOTS (default: temp folder).
# All tests use demo mode or no backend: nothing is sent to Supabase.
set -uo pipefail
cd "$(dirname "$0")/../.."
PORT="${PORT:-8765}"
python3 -m http.server "$PORT" >/dev/null 2>&1 &
SERVER=$!
trap 'kill $SERVER' EXIT
sleep 1
export BASE="http://localhost:$PORT/"
status=0
for t in community gear camera-pickers signed-settings likes admin-tools security accounts media-privacy; do
  out=$(node "tests/e2e/$t.js" 2>&1)
  if echo "$out" | grep -q "ALL PASSED"; then echo "PASS $t ($(echo "$out" | grep -c '^PASS') checks)"
  else echo "FAIL $t"; echo "$out" | grep -E "^FAIL|Error" | head -10; status=1; fi
done
exit $status
