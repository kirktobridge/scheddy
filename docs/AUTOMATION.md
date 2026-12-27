# Automation

Claude works through [BACKLOG.md](BACKLOG.md) on GitHub's machines, one step per
run, and asks you to playtest when it runs out.

Each run of **Build next backlog item**
([build-next.yml](../.github/workflows/build-next.yml)) starts with a plain
script that takes the first of these that applies. Before using Claude, it checks
how much of your plan is left:

| What it finds | What happens | Uses Claude? |
|---|---|---|
| Claude's pull request is waiting for checks, or for you | Stops | No |
| Claude's pull request failed, or conflicts with `main` | Fixes it | Yes |
| Claude's review was cut off | Restarts the review | Yes |
| An item an earlier run didn't finish | Carries on with it | Yes |
| A playtest issue you closed | Turns your comments into backlog items | Yes |
| An open backlog item | Builds it and opens a pull request | Yes |
| Nothing to build | Opens a "Playtest time" issue, once | No |

**PR** ([pr.yml](../.github/workflows/pr.yml)) then runs the typecheck, tests and
build, and takes screenshots of the demo data. A separate Claude session with
read-only access reviews the change. If it all passes, it merges.

**Runs go back to back.** When a pull request merges or needs fixing, or a run
stops partway through an item, the next run starts right away. The timer picks
things up again after a skipped turn, a failure or a cancelled run.

## The whole loop

Colors show how far along each part is. When one changes, move its name to another
`class` line near the end of the diagram's code.

```mermaid
flowchart TB
  subgraph intake["Intake: you decide what's worth building"]
    ideas["Your ideas"]
    pipeline["Idea-to-backlog pipeline"]
    check["Idea check<br/>real example, risk, your OK"]
    backlog[("Backlog<br/>in build order")]
    ideas --> pipeline --> check
    check -->|"OK: 'just ship' or 'ask me'"| backlog
  end

  subgraph trigger["Trigger"]
    nas(["NAS timer<br/>every 2 hours"])
    gh(["GitHub timer<br/>backup"])
  end

  subgraph loop["The loop: runs by itself"]
    pick{"What needs<br/>doing?"}
    usage{"Usage<br/>under 70%?"}
    wait["Wait for<br/>the timer"]
    build["Claude does one step<br/>fix, finish, sort feedback or build"]
    save["Save unfinished work"]
    review["Tests, screenshots,<br/>separate Claude review"]
    merge["Merge"]
    next["Start the next run<br/>right away"]
    pick -->|work| usage
    usage -->|yes| build
    usage -->|no| wait
    build -->|done| review
    build -->|cut off| save
    review -->|passed| merge
    review -->|problems| next
    save --> next
    merge --> next
    next --> pick
  end

  subgraph feedback["Feedback: you try it"]
    site["Live site"]
    ask["'Try it' issue<br/>for 'ask me' items"]
    playtest["'Playtest time' issue<br/>when nothing is left"]
    checkin["Daily check-in<br/>books time on your calendar"]
    comments["You comment and<br/>close the issue"]
    site --> ask --> comments
    playtest --> comments
    checkin -.-> comments
  end

  stuck["Stuck: it stops and<br/>assigns it to you"]

  subgraph key["Key"]
    k1["Working, seen for real"]
    k2["Built, not seen for real yet"]
    k3["Planned"]
    k4["You"]
  end

  nas --> pick
  gh --> pick
  backlog --> pick
  merge --> site
  pick -->|nothing left| playtest
  pick -->|too many tries| stuck
  comments -->|sorted into items| check

  classDef proven fill:#bbf7d0,stroke:#15803d,color:#111827
  classDef built fill:#fef08a,stroke:#a16207,color:#111827
  classDef planned fill:#e5e7eb,stroke:#6b7280,color:#111827,stroke-dasharray:6 4
  classDef you fill:#ffffff,stroke:#374151,color:#111827

  class backlog,nas,gh,pick,usage,build,save,review,merge,site proven
  class check,wait,next,ask,playtest,stuck built
  class pipeline,checkin planned
  class ideas,comments you
  class k1 proven
  class k2 built
  class k3 planned
  class k4 you

  classDef group fill:#f8fafc,stroke:#94a3b8,color:#111827
  class intake,trigger,loop,feedback,key group
```

## Your part

- **OK ideas before they're built.** Anything you didn't ask for yourself waits in
  the backlog's "Needs you" column with an example and the risk. Your answer in a
  playtest issue, or in a chat with Claude, releases it.
- **"Try it" issues** appear as soon as an item marked `ask` in the backlog's
  Feedback column ships. Comment, then close it. The loop doesn't wait for you.
- **Playtest issues** are assigned to you, so GitHub notifies you. Comment with
  whatever you noticed, then **close the issue**. That starts the sorting right
  away, even with the timer off. Close it without commenting to skip the round.
- **Feedback at any other time:** open an issue, label it `playtest`, and close it.
- **Smaller things the reviewer noticed** but didn't block on are listed in the
  next playtest issue. Say which ones you want.
- **Questions** Claude can't answer alone go in the backlog's "Needs you" column
  and into the next playtest issue.
- **Pull requests assigned to you** need a decision. Claude stops on a pull
  request after four rounds, or if it can't make progress, and labels it
  `needs-you`. Remove the label to have it try again.

## The live site

<https://kirktobridge.github.io/scheddy/> always has the latest merged version
([live-site.yml](../.github/workflows/live-site.yml)). Refresh once after an
update, because the first load can still show the previous version. Add `?mock=1`
for the demo data and `?mock=0` to go back to your real calendars.

## Switches

- **Timer:** on, every 2 hours. To turn it off, put `# ` in front of the two
  `schedule` lines in `build-next.yml`, or use Actions → Build next backlog item
  → ⋯ → Disable workflow, which also works from a phone browser. GitHub often
  starts timed runs hours late, or skips them.
- **A timer of your own:** anything that can call GitHub's API, such as a home
  server, can start **Build next backlog item** with `timer` set to `true`. That
  run then follows the same limits as GitHub's timer.
- **Back to back:** on. To go back to one run per timer slot, add a repository
  variable named `BACK_TO_BACK` set to `off` (Settings → Secrets and variables →
  Actions → Variables). Cancelling a run also ends the chain until the next slot.
- **Auto-merge:** in `pr.yml`, set `AUTO_MERGE` to `'false'` to merge everything
  yourself. Changes to Claude's own instructions or workflows are always yours to
  merge.
- **By hand:** Actions → Build next backlog item → Run workflow. You can name an
  item, such as `B-17`, or give it fewer minutes.

## Usage

- Timed and back-to-back runs skip their turn once 70% of your 5-hour or weekly limit is used
  (`MAX_USAGE` in `build-next.yml`). Runs you start by hand only stop when the
  limit is reached. Each run's summary shows both percentages.
- The check happens before the work starts, so one run can still go past 70%.
  Reviews aren't checked.
- One item per run, one run at a time.
- **Unfinished work is kept.** Claude gets 50 minutes per run, because its access
  to GitHub lasts an hour. If it runs out of time or usage, a script saves
  everything to the item's `auto/run-…` branch, and the next run carries on from
  there. After six runs on one item, you're asked to take a look. To drop an
  unfinished item, delete its branch.
- If a run makes no progress, the next one tries again. After two failures in a row, timed
  runs stop and you're assigned the "A build run failed" issue. Close it to carry
  on. Running out of usage doesn't count as a failure.
- Runs use your Claude subscription, through the `CLAUDE_CODE_OAUTH_TOKEN`
  repository secret. Make a new one with `claude setup-token`.

## Good to know

- This repo is public, so issues, run logs (including your usage percentages) and
  screenshots are too. Screenshots
  only contain demo data, but **don't paste your real calendar into feedback**.
- Only comments from you and people with access to the repo are used. Playtest
  issues are locked, so strangers can't comment on them.

## Ideas for later

Not planned, and not in the backlog, so nothing builds these until you say so.

- **Daily check-in that books playtest time** (parked 2026-12-27). Once a day,
  Claude looks for anything waiting on you: a playtest issue, a pull request that
  needs you, or a loop that has gone quiet. It then finds a free 30 minutes on
  your calendar, on a weekday evening or a work-from-home day, adds an event that
  links to what's waiting, and moves the event if you miss it. It would be a
  scheduled task in Claude rather than on GitHub, so your calendar stays out of
  this public repo.
