# Implementation prompt — SHOP-482 slice 01: Characterization tests for quote()

## Your task
Add tests that pin the current output of `CheckoutService.quote()` exactly as it behaves today. Do not change production code.

**Non-goals (do NOT do these in this change):**
- Any change under `api/services/`, `api/routes/` or `db/`.

## Context: how it works today
- `api/services/checkout.ts:41` sums line items, then calls `computeTax` (`api/services/tax.ts:12`).

## Shape
none (tests only)

## Make it look like the code around it
- **Mirror:** `api/services/__tests__/tax.test.ts` for table-driven tests. Read it first. Match its structure, naming, error handling and test style.
- **Conventions here:**
  - Money is integer cents, `*Cents` in code and `*_cents` in SQL (`api/repos/orders.ts:30`)
  - Request bodies are validated with zod in the route, never in services (`api/routes/checkout.ts:22`)
  - Services are plain functions taking a repo argument; no classes, no globals (`api/services/checkout.ts:41`)
  - One migration per change, numbered, never edited after merge (`db/migrations/0007_orders.sql:1`)
  - Pure rules get table-driven tests next to them in `__tests__/` (`api/services/__tests__/tax.test.ts:1`)
- Reuse existing helpers before writing new ones. Add no new dependency or pattern unless a decision says so.
- If the mirrored code does something you think is wrong, follow it anyway and say so in your walkthrough. Don't fix it in this slice.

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
Reply with a PR walkthrough (summary, what changed by intent, how to review, how tested, where the code differs from the Mirror and why, anything you were unsure about).
Put this line in the PR description: `TIPS-Slice: SHOP-482-coupon-codes#1`
