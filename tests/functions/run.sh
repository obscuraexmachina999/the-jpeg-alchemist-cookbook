#!/usr/bin/env bash
# Runs the upload gateway under Deno against a fake Supabase server.
# Needs Deno 2 (set DENO=/path/to/deno if it isn't on PATH) and network access
# to the npm registry the first time (for supabase-js). Never touches Supabase.
set -euo pipefail
cd "$(dirname "$0")/../.."
DENO="${DENO:-$(command -v deno || true)}"
if [ -z "$DENO" ]; then echo "SKIP gateway integration: Deno not installed"; exit 0; fi
DENO="$DENO" node tests/functions/gateway-integration.mjs
