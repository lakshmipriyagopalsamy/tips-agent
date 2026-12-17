# Implementation prompt — SHOP-482 slice 06: Receipt shows discount; enable flag in staging

## Your task
Show a discount line on the receipt when `discount_cents > 0`, and turn on `checkout.coupons` in staging only.

**Non-goals (do NOT do these in this change):**
- Production flag change. Any API change.

## Context: how it works today
- `web/src/checkout/Receipt.tsx` renders order totals from the order API response, which now includes `discount_cents` (slice 5).

## Decisions already made (do not re-decide)
- **D5:** flag stays off in production; flipping it is a separate change after a staging soak.

If you believe a decision is wrong or impossible, STOP and explain why instead of working around it.

## Scope
- Files you are expected to change: `web/src/checkout/Receipt.tsx`, `web/src/checkout/__tests__/Receipt.test.tsx`, `config/flags/staging.json`
- Files you must NOT change: `config/flags/production.json`, `api/**`
- Budget: at most 60 changed lines of non-test code. If you cannot finish within budget or scope, STOP and report what remains and a suggested split.

## Team conventions to follow
- Format money with the existing `formatMoney` helper.

## Tests
- Discount line shown only when `discount_cents > 0`.
- Run: `npm test -- Receipt`

## When you are done
Reply with a PR walkthrough (summary, what changed by intent, how to review, how tested, anything you were unsure about).
Put this line in the PR description: `TIPS-Slice: SHOP-482-coupon-codes#6`
