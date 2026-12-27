---
name: backlog
description: Capture, triage, and groom backlog items in docs/BACKLOG.md. Use when the user shares an idea ("idea:", "add to the backlog"), gives playtest feedback, asks what to do next, or asks to groom/reprioritize the backlog.
---

# Backlog

[docs/BACKLOG.md](../../../docs/BACKLOG.md) is the whole state: an **Open** table
in build order, and a **Done** table. Its shape is checked by
[tests/docsSchema.test.ts](../../../tests/docsSchema.test.ts) and read by the
build workflow, so run `npm test` after editing it, and change the test and the
workflow in the same commit if you change the format.

## Adding ideas or feedback

1. **Split it up.** One item per thing that can ship by itself.
2. **Check for overlap** with open and done items. Extend an open item rather
   than adding a near-duplicate. Something broken in a done item is a new item.
3. **Write the title as the outcome** for the user, in about ten words, clear
   enough to build from without the original conversation. Next free `B-nn` ID;
   IDs are never reused.
4. **Size it** S, M or L, and **place it** in the order: broken things first,
   then what the user cared most about, then small before large.
5. **Write a plan only if it needs one**: the title can't carry the detail, or
   there's a real design choice. Then add `docs/plans/plan-N-<slug>.md` covering
   the goal, the approach and what's out of scope. Keep the user's own words
   where they say what they want.
6. **Check the idea before it can be built.** Work through one real example from
   the user's life, who it helps, and what it could make worse (for instance, a
   rule that is right on paper but blocks days they really have off). If the user
   is here, talk it through and get their OK. If they aren't, or the idea came
   from Claude or a reviewer rather than from them, put "OK to build?" with the
   example and the risk under **Needs you**. A plain bug they reported needs no OK.
7. **Decide on feedback now**, not at build time. Put `ask` under **Feedback** when
   how it feels matters: a new view or flow, or anything sized L. Leave it blank
   for fixes and small tweaks. An `ask` item still ships; the user is asked to try
   it right away while other work carries on. If a new item builds on one that is
   waiting for feedback, say so under **Needs you**.
8. If something can't be built until the user decides, put the question in
   **Needs you**, in plain words with a real example. When the likely answers are
   short, end it with them: `Options: first; second (recommended); third`. They
   become tick boxes for the user, who is asked as soon as it merges. Clear the cell once it's answered,
   or drop the item if the answer is no.

## Finishing or dropping an item

Move its row to **Done** with `✅ YYYY-MM-DD`, or `✂️ reason` if dropped.

## Answering "what's next?"

The top open row with nothing under "Needs you".
