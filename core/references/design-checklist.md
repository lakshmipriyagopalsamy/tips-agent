# Design checklist (prompts, not a form)

Scan this list and raise only the items that are real choices for **this** ticket. If the codebase or a skill pack already settles an item, cite that instead of asking.

## Behaviour & contracts
- Inputs: where is validation done, and what happens to invalid input (reject, coerce, ignore)?
- Outputs: does any API, event, file or UI contract change? Is it backward compatible? Who consumes it?
- Defaults and empty states: zero items, null, missing config, first-time user.

## Failure semantics
- What can fail (I/O, network, third party, parsing, concurrency)? For each: retry, fail fast, degrade, or compensate?
- Exceptions vs. result types vs. error codes — follow the codebase's existing style unless there is a reason not to.
- Partial failure: if step 3 of 5 fails, what state is left behind?
- User-facing error messages vs. logged detail. No secrets/PII in either.

## Data
- Which data structure, and why (lookup vs. order vs. uniqueness; expected size)? Expected complexity of hot loops.
- Persistence: new table/column/index? Migration and backfill strategy? Expand → migrate → contract?
- Consistency: transaction boundaries; idempotency for anything that can be retried or double-submitted.
- Caching and invalidation.

## Concurrency & scale
- Can two requests race on the same record? Locking / optimistic versioning / unique constraints?
- Loops over unbounded collections; pagination; batch sizes; timeouts.

## Delivery
- Feature flag or config toggle? Default off? Who flips it?
- Rollout and rollback: is revert safe after data has been written?
- Observability: what log, metric or trace tells us it works in production?

## Security & privacy
- Authn/authz on new paths. Input that reaches SQL, shell, HTML, file paths.
- Personal data stored, logged or sent somewhere new.

## Testing
- Which level proves each acceptance criterion (unit, integration, contract, e2e)?
- Characterization tests needed before refactoring untested code?
