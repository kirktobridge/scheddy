#!/usr/bin/env bash
# Asks how much of the Claude plan is used, by sending one tiny request and
# reading the usage report that comes back with it. Used by build-next.yml.
# Needs CLAUDE_CODE_OAUTH_TOKEN. Prints shell assignments:
#   status=allowed|allowed_warning|rejected|unknown
#   five_hour=<percent or empty>  week=<percent or empty>
set -uo pipefail
dir="${RUNNER_TEMP:-/tmp}/claude-usage"
mkdir -p "$dir/empty"
if [[ ! -x "$dir/node_modules/.bin/claude" ]]; then
  npm install --silent --no-fund --no-audit --prefix "$dir" @anthropic-ai/claude-code >&2 || true
fi
# Run in an empty folder so no project instructions are loaded.
(cd "$dir/empty" && timeout 90 "$dir/node_modules/.bin/claude" -p 'Reply with just: ok' \
  --model haiku --max-turns 1 --tools "" --output-format stream-json --verbose \
  < /dev/null > "$dir/out.jsonl" 2> "$dir/err.txt") || true
report=$(jq -Rc 'fromjson? | select(.type == "rate_limit_event") | .rate_limit_info' "$dir/out.jsonl" 2> /dev/null | tail -1)
jq -r '
  def percent: if type == "number" then (. * 100 | round | tostring) else "" end;
  "status=\(.status // "unknown" | select(test("^[a-z_]+$")))",
  "five_hour=\(.unifiedWindows.five_hour.utilization | percent)",
  "week=\(.unifiedWindows.seven_day.utilization | percent)"
' <<< "${report:-"{}"}"
