# Automation

Claude can work through [BACKLOG.md](BACKLOG.md) on GitHub's machines, one item
at a time. Nothing reaches `main` until you merge it.

1. **Build next backlog item** ([build-next.yml](../.github/workflows/build-next.yml))
   picks the next open item, builds it with the **ship** skill, and opens a pull
   request from an `auto/…` branch.
2. **PR** ([pr.yml](../.github/workflows/pr.yml)) runs the typecheck, tests and
   build, and takes screenshots of the demo data. If those pass, a separate
   Claude session with read-only access reviews the change and posts its verdict.
3. You merge it, or close it.

Only one `auto/…` pull request is open at a time. While it waits for you, runs
stop straight away without using Claude. If it failed its checks or review, or
conflicts with `main`, the next run fixes it, until it has had four rounds.

## Setup (once)

1. Install the [Claude GitHub App](https://github.com/apps/claude) on this repo.
2. On your computer, run `claude setup-token`. Save the result as a repository
   secret named `CLAUDE_CODE_OAUTH_TOKEN` (Settings → Secrets and variables →
   Actions). Runs then use your Claude subscription's limits.

## Running it

- **By hand:** Actions → Build next backlog item → Run workflow. You can name an
  item, such as `B-28`.
- **On a timer:** off by default. Remove the `# ` from the two `schedule` lines
  in `build-next.yml`. Comment them out again to stop.

## Good to know

- A run that hits your usage limit or the two-hour cap before it opens a pull
  request loses its work. The next run starts that item again.
- If you close a pull request without merging, the item is still open, so the
  next run picks it again. Reword or drop it in the backlog first.
- This repo is public, so run logs and screenshots are too. They only ever
  contain demo data.
