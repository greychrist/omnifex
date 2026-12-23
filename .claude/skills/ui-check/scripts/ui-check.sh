#!/bin/bash
# Rebuilds only what changed, then runs ui-check.mjs.
set -e
cd "$(dirname "$0")/../../../.."
stale() { [ ! -f "$1" ] || [ -n "$(find "${@:2}" -type f -newer "$1" -print -quit)" ]; }
log=$(mktemp -t ui-check-build)
trap 'rm -f "$log"' EXIT
build() { npm run "$1" >"$log" 2>&1 || { tail -30 "$log"; exit 1; }; }
if stale dist-web/index.html src index.html vite.web.config.ts package.json; then build build:web; fi
if stale .vite/build/omnifex-server.js daemon src package.json; then build build:daemon; fi
node --no-warnings .claude/skills/ui-check/scripts/ui-check.mjs "$@"
