#!/usr/bin/env bash
# Opens the built app in a headless browser with the demo data, clicks through the
# views in screenshots.cjs, checks what they should show, and saves pictures in
# screenshots/. Run it with: npm run browser-check
# Needs Playwright outside the repo: NODE_PATH, or /tmp/node_modules (see the
# visual-check skill).
set -euo pipefail
npx vite build
# Not through npx: stopping npx leaves the server running, and whoever started this
# script then waits for it forever.
node node_modules/vite/bin/vite.js preview --port 4173 --strictPort > /dev/null 2>&1 &
server=$!
trap 'kill $server 2> /dev/null || true' EXIT
timeout 30 bash -c 'until curl -sf http://localhost:4173/ > /dev/null; do sleep 1; done'
rm -rf screenshots
NODE_PATH="${NODE_PATH:-/tmp/node_modules}" node scripts/screenshots.cjs http://localhost:4173 screenshots
