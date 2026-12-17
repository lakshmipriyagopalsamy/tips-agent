# Implementation prompt — SHOP-482 slice 01: Characterization tests for quote()

## Your task
Add tests that pin the current output of `CheckoutService.quote()` exactly as it behaves today. Do not change production code.

**Non-goals (do NOT do these in this change):**
- Any change under `api/services/`, `api/routes/` or `db/`.

## Context: how it works today
- `api/services/checkout.ts:41` sums line items, then calls `computeTax` (`api/services/tax.ts:12`).

## Decisions already made (do not re-decide)
- None for this slice. It must not change behaviour.

If you believe a decision is wrong or impossible, STOP and explain why instead of working around it.

## Scope
- Files you are expected to change: `api/services/__tests__/checkout.quote.test.ts`
- Files you must NOT change: `api/services/**`, `api/routes/**`, `db/**`
- Budget: at most 0 changed lines of non-test code. If you cannot finish within budget or scope, STOP and report what remains and a suggested split.

## Team conventions to follow
- Test names describe behaviour ("totals a multi-item cart").

## Tests
- Cases: empty cart, single item, multiple items, tax rounding edge, zero-price item, large quantity.
- Run: `npm test -- checkout.quote`

## When you are done
Reply with a PR walkthrough (summary, what changed by intent, how to review, how tested, anything you were unsure about).
Put this line in the PR description: `TIPS-Slice: SHOP-482-coupon-codes#1`
