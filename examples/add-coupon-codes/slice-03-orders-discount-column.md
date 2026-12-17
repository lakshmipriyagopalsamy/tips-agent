# Implementation prompt — SHOP-482 slice 03: discount_cents on orders

## Your task
Add `orders.discount_cents` (integer, not null, default 0) and expose it in the orders repo. No code sets it yet.

**Non-goals (do NOT do these in this change):**
- Changing how `subtotal_cents` or totals are computed.

## Context: how it works today
- `api/repos/orders.ts:30` inserts orders; the revenue report (`api/jobs/revenue-report.ts:18`) reads `subtotal_cents`.

## Decisions already made (do not re-decide)
- **D4:** keep `subtotal_cents` meaning unchanged; the discount lives in its own column.

If you believe a decision is wrong or impossible, STOP and explain why instead of working around it.

## Scope
- Files you are expected to change: `db/migrations/0013_orders_discount.sql`, `api/repos/orders.ts`
- Files you must NOT change: `api/services/**`, `api/jobs/revenue-report.ts`
- Budget: at most 40 changed lines of non-test code. If you cannot finish within budget or scope, STOP and report what remains and a suggested split.

## Team conventions to follow
- Additive migration only; it must be safe with the old code still running.

## Tests
- Existing order tests pass; new test reads back `discount_cents = 0`.
- Run: `npm run db:migrate && npm test -- orders`

## When you are done
Reply with a PR walkthrough (summary, what changed by intent, how to review, how tested, anything you were unsure about).
Put this line in the PR description: `TIPS-Slice: SHOP-482-coupon-codes#3`
