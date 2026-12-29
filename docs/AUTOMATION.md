# Automation

Claude works through [BACKLOG.md](BACKLOG.md) unattended, with
[Biryani](https://github.com/kirktobridge/biryani).
[How it works](https://github.com/kirktobridge/biryani/blob/main/docs/HOW-IT-WORKS.md)
covers what a run does, your part in it, and the diagram of the whole loop.

## What's in this repo

- [build-next.yml](../.github/workflows/build-next.yml) says when a run starts, and
  which version of Biryani it uses.
- [pr.yml](../.github/workflows/pr.yml) holds Scheddy's own checks and screenshots,
  then hands over to Biryani for the review and the merge.
- [biryani.json](../.github/biryani.json) is what Biryani needs to know about Scheddy:
  how to install and test it, and what must never be merged.
- The issue types in `.github/ISSUE_TEMPLATE/`, and the marked part at the end of
  [CLAUDE.md](../CLAUDE.md), belong to Biryani. Changes to them here get replaced.
- [screenshots.cjs](../scripts/screenshots.cjs) lists the views to check in a browser. Biryani's
  [screens.cjs](../.github/biryani/screens.cjs) opens them, and gets replaced the same way.

## The live site

<https://kirktobridge.github.io/scheddy/> always has the latest merged version
([live-site.yml](../.github/workflows/live-site.yml)). Refresh once after an
update, because the first load can still show the previous version. Add `?mock=1`
for the demo data and `?mock=0` to go back to your real calendars.

## Got an idea?

- **You can say it in two sentences:**
  [the form](https://github.com/kirktobridge/scheddy/issues/new?template=feedback.yml).
- **It's big or vague:** [talk it through](https://claude.ai/code?repositories=kirktobridge/scheddy,kirktobridge/biryani&prompt=Interview%20me%20about%20an%20idea%20for%20Scheddy%2C%20the%20way%20%22New%20ideas%22%20in%20CLAUDE.md%20says.%0A%0AMy%20idea%3A%20). Bookmark
  that link. The chat ends with your OK, and the loop takes it from there.

## Switches

- **Usage limit, back to back, pausing Scheddy:** in Biryani's
  [policy.json](https://github.com/kirktobridge/biryani/blob/main/policy.json). A
  change there counts from the next run on.
- **Timer:** the home server starts a run every so many minutes: `every` in the same
  [policy.json](https://github.com/kirktobridge/biryani/blob/main/policy.json), now 30.
  Nothing else restarts Scheddy after a pause or a failure, so if runs stop, look there
  first. [How it's set up](https://github.com/kirktobridge/biryani#the-timer).
- **Everything off:** Actions → Build next backlog item → ⋯ → Disable workflow. Also
  works from a phone browser.
- **Merge everything yourself:** in `pr.yml`, add `auto_merge: false` under `with:`.
- **By hand:** Actions → Build next backlog item → Run workflow. You can name an item,
  such as `B-17`, or give it fewer minutes.
- **A newer version of Biryani:** nothing to do. Scheddy follows `v1`, which moves when you
  press Release in Biryani, and each run first updates Biryani's files here. To stop
  that, set `auto_update` to `false` in `biryani.json`; you then get an issue instead.
- **Go back to an earlier Biryani:** press Release there and fill in the version, such as
  `v1.0`.

## Good to know

- This repo is public, so issues, run logs (including your usage percentages) and
  screenshots are too. Screenshots only contain demo data, but **don't paste your real
  calendar into feedback**.
- Runs use your Claude subscription, through the `CLAUDE_CODE_OAUTH_TOKEN` repository
  secret. Make a new one with `claude setup-token`.
- To use the same **backlog** and **ship** skills in Claude Code on your computer:
  `/plugin marketplace add kirktobridge/biryani`, then `/plugin install loop@biryani`.

## Ideas for later

Not planned, and not in the backlog, so nothing builds these until you say so.

- **Daily check-in that books playtest time** (parked 2026-12-27). Once a day,
  Claude looks for anything waiting on you: a playtest issue, a pull request that
  needs you, or a loop that has gone quiet. It then finds a free 30 minutes on
  your calendar, on a weekday evening or a work-from-home day, adds an event that
  links to what's waiting, and moves the event if you miss it. It would be a
  scheduled task in Claude rather than on GitHub, so your calendar stays out of
  this public repo.
