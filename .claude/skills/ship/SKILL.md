---
name: ship
description: Deliver a backlog item end-to-end — plan → implement → verify → doc close-out → commit. Use when asked to "do B-nn", "next item", or hand over any feature-sized chunk of work.
---

# Shipping a backlog item

The full delivery loop for one item from [docs/BACKLOG.md](../../../docs/BACKLOG.md).
Ordered; don't skip the close-out — that's the step that keeps the backlog
truthful across sessions.

## 1. Scope

Read the backlog row and, if it links one, its plan doc in
[docs/plans/](../../../docs/plans/).
Restate in 2–3 sentences what will be built and what's explicitly out of
scope, then proceed (don't wait for approval unless the plan conflicts with
the current code or the request).

If the item has an unshipped dependency (see the note under the Open table),
stop and say so instead of silently building the dependency too.

## 2. Implement

Follow the plan doc. Deviations are fine when the code demands them, but
**note each one out loud and in the plan doc** during close-out — never
silently absorb a plan change. Respect the safety invariant (POST-only write
path, no OAuth scope widening) at all times.

## 3. Verify

Run the **verify** skill in full (tests, typecheck, behavior check matched to
the change, safety invariant). For feature-sized diffs, also run `/simplify`
on the working tree before committing.

## 4. Close out docs

- **BACKLOG.md** — move the row to **Done** with `✅ YYYY-MM-DD` (format
  defined by the **backlog** skill).
- **Plan doc** — record what shipped and any deviations from the plan; if the
  plan has remaining items, leave it clear what's still open.
- **JOURNAL.md** — append an entry to
  [docs/JOURNAL.md](../../../docs/JOURNAL.md) (format defined there): 1–3
  sentences at product altitude on what changed and why.
- **ARCHITECTURE.md** — update *only if* an invariant, data flow, or module
  boundary changed. Cosmetic/UI work doesn't touch it.
- **CLAUDE.md** — only if a workflow-level fact changed (new command, new
  convention). Rare.

## 5. Commit and push

Straight to `main`, conventional-commit subject ≤ 50 chars, one commit per
coherent change (implementation and doc close-out may be separate commits).
Rerun tests + typecheck if anything changed since verify. Then `git push`.

## Unattended runs

When running in GitHub Actions (`$GITHUB_ACTIONS` is `true`), these replace the
steps above where they differ. See [docs/AUTOMATION.md](../../../docs/AUTOMATION.md).

- **Never push to `main` and never merge.** Stay on the branch you were given,
  commit there, `git push -u origin HEAD`, then open a pull request against
  `main` with `gh pr create`. This replaces "straight to `main`" in step 5, in
  the **verify** skill and in CLAUDE.md.
- **One item per run**, no batch mode. If its plan has parts that are useful by
  themselves, ship the first one: leave the backlog row open and say in the plan
  doc what remains.
- **Save as you go.** A run can be cut off at any moment, and the next one only
  has your commits to go on. After each piece that works, commit and
  `git push -u origin HEAD`. In the message body, say what's done, what's next,
  and anything you tried that didn't work. Open the pull request only when the
  item is finished.
- **Skip the WSL `PATH` step.** Node is already set up, and Playwright and its
  browser are already in `/tmp/node_modules`.
- **Let the reviewer see it.** If the change adds a view or mode the current shots
  don't show, add a shot of it to `SHOTS` in `scripts/screenshots.cjs`.
- **Don't touch `.github/` or `.claude/`.**
- If the item can't be built without a decision from the user, don't guess. Put
  the question in its **Needs you** cell in BACKLOG.md, so later runs skip it,
  and open the pull request with only that change.
- **Pull request body:** what changes for the user, how you verified it, any
  deviations from the plan, and what you're least sure of.

## Batch mode

Asked for multiple items ("do plan 6")? Ship them one at a time — full loop
per item, commit between items — never one mega-diff.
