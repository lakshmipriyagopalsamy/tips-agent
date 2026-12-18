# Implementation prompt — SHOP-482 slice 04: Pure applyCoupon() domain function

## Your task
Add `applyCoupon(subtotalCents, currency, coupon) → { discountCents }` in `api/domain/coupons.ts`. Pure function, no I/O.

**Non-goals (do NOT do these in this change):**
- Calling it from checkout. Persisting anything.

## Context: how it works today
- No coupon logic exists yet. Money is integer cents throughout the codebase.

## Shape
`applyCoupon(subtotalCents, coupon, now) → { discountCents } | { error: 'COUPON_INVALID' }`

## Make it look like the code around it
- **Mirror:** `api/services/tax.ts` for a pure money rule, `api/services/__tests__/tax.test.ts` for tests. Read it first. Match its structure, naming, error handling and test style.
- **Conventions here:**
  - Money is integer cents, `*Cents` in code and `*_cents` in SQL (`api/repos/orders.ts:30`)
  - Request bodies are validated with zod in the route, never in services (`api/routes/checkout.ts:22`)
  - Services are plain functions taking a repo argument; no classes, no globals (`api/services/checkout.ts:41`)
  - One migration per change, numbered, never edited after merge (`db/migrations/0007_orders.sql:1`)
  - Pure rules get table-driven tests next to them in `__tests__/` (`api/services/__tests__/tax.test.ts:1`)
- Reuse existing helpers before writing new ones. Add no new dependency or pattern unless a decision says so.
- If the mirrored code does something you think is wrong, follow it anyway and say so in your walkthrough. Don't fix it in this slice.

## Decisions already made (do not re-decide)
- **D1:** integer cents + currency; reject a currency mismatch.
- **D3:** round half-up to the cent, on the discount amount.

If you believe a decision is wrong or impossible, STOP and explain why instead of working around it.

## Scope
- Files you are expected to change: `api/domain/coupons.ts`, `api/domain/__tests__/coupons.test.ts`
- Files you must NOT change: `api/services/**`, `api/routes/**`, `db/**`
- Budget: at most 70 changed lines of non-test code. If you cannot finish within budget or scope, STOP and report what remains and a suggested split.

## Team conventions to follow
- No floats for money except inside the percentage calculation, rounded immediately.

## Tests
- Percentage, fixed, fixed larger than subtotal (clamps to 0), half-up at .5 cent, currency mismatch.
- Run: `npm test -- domain/coupons`

## When you are done
Reply with a PR walkthrough (summary, what changed by intent, how to review, how tested, where the code differs from the Mirror and why, anything you were unsure about).
Put this line in the PR description: `TIPS-Slice: SHOP-482-coupon-codes#4`
