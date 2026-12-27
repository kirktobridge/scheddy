# Plan 17: Leave balance and planning

**Backlog items:** B-42 (after B-41, [Plan 16](plan-16-leave-count.md))
**Track:** feature (from the 2026-12-27 playtest, issue #21)

## Goal

In the user's words: "Track my balance and plan with it."

- "Settings: today's balance, accrual amount and how often, carry-over limit
  or cap, and when unused days expire."
- "Subtract leave already planned, by matching a word like 'PTO' on future
  calendar events."
- "On each trip, show my projected balance before and after it."
- "If a trip or its knock-on effect on later planned leave takes the balance
  below zero, list it last and mark it, like 'short by 1.5 days'."
- "Balances stay in my browser. Use made-up numbers in the demo."

## Approach

1. **Settings** (new "Leave" section, localStorage only, in export/import):
   - balance today (days, decimals allowed) and the date it was entered;
   - accrual: amount + period (per month, every two weeks, per year);
   - carry-over limit / cap (days, optional);
   - expiry: the date each year when days above the carry-over limit are lost
     (optional);
   - planned-leave keyword(s), default `PTO`, same comma syntax as metric
     rules.
2. **Engine** (pure, `src/lib/leaveBalance.ts`): a day-by-day ledger from the
   balance date forward. Accruals add on their schedule, the cap clips, expiry
   trims on its date. Future calendar events matching the keyword subtract
   their leave cost, counted with B-41's rules (weekends, holidays and home
   days cost nothing). For a candidate trip, insert it into the ledger and
   report the balance just before and just after it, and the lowest balance
   from then on (the knock-on effect on later planned PTO).
3. **Trip results**: each card shows "Balance 8.5 → 5.5 days". Trips whose
   lowest balance goes below zero sort after all others and carry a mark like
   "Short by 1.5 days".
4. **Mock mode**: made-up settings (e.g. 10 days, 1.25 a month) and one or two
   future "PTO" events in the mock data. Never real numbers.

## Testing

- `tests/leaveBalance.test.ts`: accrual on each period, cap, expiry, planned
  PTO subtraction, before/after for a trip, knock-on shortfall from a later
  PTO event.
- Mock test: cards show before/after balances; a trip that overdraws sorts
  last with "Short by N days".

## Out of scope

- Half-day PTO events: a matching event costs its workdays in full. Revisit
  if feedback asks for it.
- Syncing balances anywhere; no backend, no new OAuth scope.
