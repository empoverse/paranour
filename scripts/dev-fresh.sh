#!/usr/bin/env bash
# Fresh local Next.js server — free :3000, clear .next, start once.
# After this starts: close old localhost tabs, open a NEW tab with DevTools
# Network → "Disable cache", then load /admin/products (hard-reload once).
set -euo pipefail
cd "$(dirname "$0")/.."

echo "→ Stopping anything on port 3000…"
if command -v lsof >/dev/null 2>&1; then
  PIDS="$(lsof -tiTCP:3000 -sTCP:LISTEN 2>/dev/null || true)"
  if [ -n "${PIDS}" ]; then
    # shellcheck disable=SC2086
    kill ${PIDS} 2>/dev/null || true
    sleep 1
  fi
fi
pkill -f "next dev" 2>/dev/null || true
sleep 1

echo "→ Removing .next…"
rm -rf .next

echo "→ Starting next dev --turbo on :3000…"
echo "   (Turbopack avoids webpack HMR wiping RSC Lazy module factories)"
echo "   Then: new browser tab + Disable cache + hard reload /admin/products"
exec npm run dev
