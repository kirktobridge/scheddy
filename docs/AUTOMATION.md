# Automation

Claude works through [BACKLOG.md](BACKLOG.md) on GitHub's machines, one step per
run, and asks you to playtest when it runs out.

Each run of **Build next backlog item**
([build-next.yml](../.github/workflows/build-next.yml)) starts with a plain
script that takes the first of these that applies:

| What it finds | What happens | Uses Claude? |
|---|---|---|
| Claude's pull request is waiting for checks, or for you | Stops | No |
| Claude's pull request failed, or conflicts with `main` | Fixes it | Yes |
| A playtest issue you closed | Turns your comments into backlog items | Yes |
| An open backlog item | Builds it and opens a pull request | Yes |
| Nothing to build | Opens a "Playtest time" issue, once | No |

**PR** ([pr.yml](../.github/workflows/pr.yml)) then runs the typecheck, tests and
build, and takes screenshots of the demo data. A separate Claude session with
read-only access reviews the change. If it all passes, it merges.

## Your part

- **Playtest issues** are assigned to you, so GitHub notifies you. Comment with
  whatever you noticed, then **close the issue**. That starts the sorting right
  away, even with the timer off. Close it without commenting to skip the round.
- **Feedback at any other time:** open an issue, label it `playtest`, and close it.
- **Questions** Claude can't answer alone go in the backlog's "Needs you" column
  and into the next playtest issue.
- **Pull requests assigned to you** need a decision. Claude stops on a pull
  request after four rounds, or if it can't make progress, and labels it
  `needs-you`. Remove the label to have it try again.

## Switches

- **Timer:** off by default. In `build-next.yml`, remove the `# ` from the two
  `schedule` lines. Every 6 hours means at most four runs a day.
- **Auto-merge:** in `pr.yml`, set `AUTO_MERGE` to `'false'` to merge everything
  yourself. Changes to Claude's own instructions or workflows are always yours to
  merge.
- **By hand:** Actions → Build next backlog item → Run workflow. You can name an
  item, such as `B-17`.

## Usage

- One item per run, one run at a time, and at most 75 minutes of Claude per run.
- After a failed run, including one that hit your usage limit, the timer waits
  about 12 hours before it tries again. Unfinished work is lost.
- Runs use your Claude subscription, through the `CLAUDE_CODE_OAUTH_TOKEN`
  repository secret. Make a new one with `claude setup-token`.

## Good to know

- This repo is public, so issues, run logs and screenshots are too. Screenshots
  only contain demo data, but **don't paste your real calendar into feedback**.
- Only comments from you and people with access to the repo are used. Playtest
  issues are locked, so strangers can't comment on them.
