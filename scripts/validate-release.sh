#!/usr/bin/env bash
# Build both Phase 0 apps from a clean install (same as CI / production gate).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
for app in assess ibo; do
  echo "==> apps/$app"
  (
    cd "$ROOT/apps/$app"
    rm -rf node_modules dist
    npm ci
    npm run build
  )
done
echo "OK: assess + ibo built successfully."