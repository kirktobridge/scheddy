#!/usr/bin/env bash
# Checks the views in screenshots.cjs in a headless browser, with the demo data, and saves
# pictures in screenshots/. Run it with: npm run browser-check
# Just the views with "help" in their name: ONLY=help npm run browser-check
# Needs Playwright outside the repo: NODE_PATH, or /tmp/node_modules (see the
# visual-check skill). Biryani owns the script that does the work.
set -euo pipefail
exec node .github/biryani/screens.cjs
