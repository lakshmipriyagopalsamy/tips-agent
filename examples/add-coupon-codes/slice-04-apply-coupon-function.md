# Implementation prompt — SHOP-482 slice 04: Pure applyCoupon() domain function

## Your task
Add `applyCoupon(subtotalCents, currency, coupon) → { discountCents }` in `api/domain/coupons.ts`. Pure function, no I/O.

**Non-goals (do NOT do these in this change):**
- Calling it from checkout. Persisting anything.

## Context: how it works today
- No coupon logic exists yet. Money is integer cents throughout the codebase.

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
Reply with a PR walkthrough (summary, what changed by intent, how to review, how tested, anything you were unsure about).
Put this line in the PR description: `TIPS-Slice: SHOP-482-coupon-codes#4`
