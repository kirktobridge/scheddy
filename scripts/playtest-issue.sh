#!/usr/bin/env bash
# Writes the text of the "Playtest time" issue. Used by build-next.yml.
# Usage: RESULT='<json from Claude>' OWNER=<login> SITE=<url> playtest-issue.sh <folder>
# The folder holds what "Decide what to do" collected:
#   shipped.md  what merged since last time    notes.md  the reviewer's notes
#   open.tsv    items waiting on an answer: ID <tab> title <tab> question
# Without a usable RESULT it lists the notes and questions as they are.
set -euo pipefail
cd "$1"
touch shipped.md notes.md open.tsv
echo "@$OWNER, the backlog is done. Time to play with the app and say what you think."
if [[ -s shipped.md ]]; then
  printf '\n### New since last time\n\n'; cat shipped.md
  printf '\nEach one links to its review and screenshots.\n'
fi
if jq -e '(.build | type) == "array" and (.questions | type) == "array" and (.dropped | type) == "array"' <<< "${RESULT:-null}" > /dev/null 2>&1; then
  jq -r '
    def line: tostring | gsub("\\s+"; " ");
    (if .build | length > 0 then
      "\n### I would build these\n\nUntick any you do not want.\n",
      (.build[] | "- [x] **\(.title | line)**: \(.why | line)")
    else empty end),
    (if .questions | length > 0 then
      "\n### Your call\n\nTick an answer, or write your own in a comment. Leave one blank to decide later.",
      (.questions | to_entries[] |
        "\n**\(.key + 1). \(if .value.id != "" then "\(.value.id | line): " else "" end)\(.value.question | line)**\n\n\(.value.detail | line)\n",
        (.value.recommended as $r | .value.options[] | "- [ ] \(line)\(if . == $r then " (recommended)" else "" end)"))
    else empty end)' <<< "$RESULT"
  asked=$(jq -r '.questions[].id' <<< "$RESULT")
else
  if [[ -s notes.md ]]; then
    printf '\n### Small things the reviewer noticed\n\nSay which of these you want done. The rest are dropped.\n\n'; cat notes.md
  fi
  asked=
fi
# No question may get lost, even if Claude skipped it.
rest=$(while IFS=$'\t' read -r id title question; do
  if [[ -n "$question" ]] && ! grep -qxF "$id" <<< "$asked"; then echo "- **$id** $title: $question"; fi
done < open.tsv)
if [[ -n "$rest" ]]; then printf '\n### Waiting on your answer\n\n%s\n' "$rest"; fi
if jq -e '.dropped | length > 0' <<< "${RESULT:-null}" > /dev/null 2>&1; then
  printf '\n<details><summary>Notes I would drop</summary>\n\n'
  jq -r '.dropped[] | "- \(.note | tostring | gsub("\\s+"; " ")) **Why:** \(.why | tostring | gsub("\\s+"; " "))"' <<< "$RESULT"
  printf '\nWant one after all? Say so in a comment.\n</details>\n'
fi
cat <<END

### Your feedback

Use [the live site]($SITE) for a few minutes, then copy this into a comment and fill in what applies. Rough notes are fine.

\`\`\`
**Broken**
-
**Confusing or annoying**
-
**Wish it did**
-
**Liked**
-
\`\`\`

This page is public, so leave out real calendar details and use the demo data (\`?mock=1\`) for screenshots.

**Close this issue when you are done.** Everything ticked gets built and your comments become backlog items. If something is unclear, you get a short follow-up issue before that part is built.
END
