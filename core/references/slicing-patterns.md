# Slicing patterns

Goal: a sequence of small PRs where each one is safe to merge on its own and has a single, sayable purpose.

## Prefer, roughly in this order
1. **Characterization tests first** — pin current behaviour of code you are about to change, with no production change. Trivial to review; makes later slices safe.
2. **Preparatory refactor** — "make the change easy, then make the easy change." Pure restructuring, no behaviour change, proven by the tests from (1).
3. **Expand / contract for data and contracts** — add the new column/field/endpoint alongside the old; migrate readers/writers; remove the old in a later slice (often a later ticket).
4. **Dark launch behind a flag** — land new code paths default-off; a later slice turns them on.
5. **Vertical thin slice** — the narrowest end-to-end path for one acceptance criterion (one happy path), then add slices for edge cases and error handling.
6. **Interface then implementation** — introduce a seam (interface, port, adapter) with the current implementation behind it, then add the new implementation.

## Avoid
- **Horizontal layers that are not mergeable alone** (e.g. "all the DB code", then "all the service code") unless each layer is dark/unused and safe.
- **Mixing refactor and behaviour change** in one PR.
- **Schema change + dependent code in one PR** (deploy ordering breaks rollbacks).
- **"Misc cleanup" riders** — put drive-by fixes in their own slice or ticket.
- **Slices that only make sense together** — if A is useless or dangerous without B, merge or re-cut them.

## Size heuristics
- Budget is changed lines of non-test, non-generated code. Tests may be as large as needed.
- If you cannot describe the slice in one sentence without "and", split it.
- 3–7 slices is typical for a normal story. One slice is fine for genuinely tiny changes; say so rather than inventing slices.
- If a story needs more than ~8 slices, suggest splitting the ticket itself and say where.

## Each slice states
- Behaviour change: yes/no (and what users/callers notice).
- Deploy notes: migrations, flags, config, ordering constraints.
- Rollback: plain revert safe? If not, why and what to do.
